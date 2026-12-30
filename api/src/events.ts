import { Hono } from 'hono';

import { bytesToBase64, decodeBase64, isJpeg } from './account';
import { body, clientIp, fail, str, type Ctx, type Env } from './auth';
import { hashPassword, iterationsFrom, verifyPassword } from './password';
import { blockedBetween, notify, notifyStmt } from './bildirim';
import { INVITE_CODE_RE, INVALID_CODES_PER_HOUR, inviteUrl, newInviteCode } from './davet';
import { CAPSULE_ADD_MS, CAPSULE_MAX_BYTES, CAPSULE_MAX_PHOTOS, CAPSULE_UPLOADS_PER_HOUR, capsuleOpensAt } from './kapsul';
import { authed, PERSON_COLS, people, toSummary, validId, viewerOf, type PersonRow, type PersonSummary, type Viewer } from './people';
import { EVENT_REASONS, findReason, FREE_MONTHLY_EVENT_LIMIT, isCardForReason, nextPeriodStart, periodOf, premiumStatus, reserveQuota } from './premium';
import { later, pushLater } from './push';
import { insertSeriesStmt, isRepeat, keepTemplateStmts, nextAfterClose, nextOccurrence, pushInvites, trDay, type Repeat } from './series';
import { clearAttempts, hitWindow, recordFailure, remainingLock, windowLeft } from './throttle';

/**
 * Etkinlikler (uygulamadaki kimgeliyo-service.ts kurallarıyla aynı; sunucu yetkilidir).
 * - Etkinliği yalnızca sahibi ve davetlileri görür; başkasına 404 event_not_found.
 * - Sahip yalnızca takip ettiği (kabul edilmiş takip) kişileri davet edebilir.
 * - Her davetli kendi yanıtını verir; sahip saat gelince yoklama alır ve etkinliği kapatır.
 * - Kapanınca yanıt ve yoklama donar; yorumlar yalnızca kapanmış etkinlikte, katılanlarca yazılır.
 * - Kişisel mesajlaşma yoktur: yorumlar dışında yazı alanı yok.
 */

export const MAX_TITLE = 80;
export const MAX_COMMENT = 500;
export const MAX_EXCUSE = 200;
export const MAX_DETAILS = 2000;
export const MAX_NOTES = 2000;
export const MAX_LOCATION = 200;
export const MAX_INVITEES = 200;
/** Etkinlik parolası (kırpılmış): en az 4, en çok 64 karakter. */
export const MIN_PAROLA = 4;
export const MAX_PAROLA = 64;
/** Yoklama parolası etkinlik başladıktan sonra bu kadar süre girilebilir; sonra giriş kapanır. */
export const PAROLA_WINDOW_MS = 15 * 60_000;
/** Davetli başına serbest hatalı parola denemesi; sonra bekleme ikiye katlanır (throttle.ts). */
export const PAROLA_FREE_FAILS = 5;
export const EVENT_LIST_LIMIT = 500;
/** Saatlik sınırlar (kişi başına). */
export const EVENTS_PER_HOUR = 30;
/** Etkinlik görseli: en çok 400 KB JPEG (uygulama en çok 1080 px genişliğe küçültür). */
export const EVENT_IMAGE_MAX_BYTES = 400 * 1024;
export const EVENT_IMAGE_UPLOADS_PER_HOUR = 30;
export const EVENT_IMAGE_CACHE_SECONDS = 86_400;
export const COMMENTS_PER_HOUR = 60;
/** Geçmiş saat denetiminde tanınan pay (uygulamadaki validateEvent ile aynı: 1 dk). */
const PAST_GRACE_MS = 60_000;
/** Yoklamaya itiraz süresi: kapanıştan sonra 7 gün. */
export const DISPUTE_WINDOW_MS = 7 * 24 * 60 * 60_000;
/** Etkinlik düzenleme: her değişiklik davetlilere bildirim ürettiği için kişi başına saatte en çok bu kadar. */
export const EDITS_PER_HOUR = 60;

/** Zil: geciken davetliye başlangıçtan sonra bu süre içinde, en çok RING_MAX kez, en az RING_GAP_MS arayla çalınır (kim çalarsa çalsın). */
export const RING_WINDOW_MS = 2 * 60 * 60_000;
export const RING_GAP_MS = 5 * 60_000;
export const RING_MAX = 3;

/** Tepki türleri (uygulamadaki sırayla): kalp ❤️, beğeni 👍, bakıyorum 👀. */
export const REACTION_KINDS = ['heart', 'like', 'eyes'] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];
const isReactionKind = (v: unknown): v is ReactionKind => typeof v === 'string' && (REACTION_KINDS as readonly string[]).includes(v);

export type Dispute = 'open' | 'accepted' | 'rejected';
export type Rsvp = 'pending' | 'going' | 'notGoing';

type EventRow = {
  id: string;
  owner_id: string;
  reason: string;
  title: string;
  starts_at: number;
  location_name: string | null;
  location_address: string | null;
  details: string;
  notes: string;
  created_at: number;
  closed_at: number | null;
  invite_card_id: string | null;
  helper_organizer_id: string | null;
  invite_code: string | null;
  /** Yalnızca sunucuda kalır; dışarıya hiçbir zaman gönderilmez (has_parola döner). */
  parola_hash: string | null;
  /** Etkinlik görselinin son değişme anı (event_images); görsel yoksa null. */
  image_v: number | null;
  /** Tekrarlayan etkinlik: serisi ve kaçıncı tekrar olduğu; değilse null. */
  series_id: string | null;
  series_no: number | null;
  /** Serinin durumu (JSON: SeriesState). */
  series_state: string | null;
  /** Kurulmuş bir sonraki tekrarın saati. */
  series_next: number | null;
};

const EVENT_COLS = `e.id, e.owner_id, e.reason, e.title, e.starts_at, e.location_name, e.location_address, e.details, e.notes,
  e.created_at, e.closed_at, e.invite_card_id, e.helper_organizer_id, e.invite_code, e.parola_hash,
  (SELECT updated_at FROM event_images WHERE event_id = e.id) AS image_v, e.series_id, e.series_no,
  (SELECT json_object('repeat', s.repeat, 'active', s.active, 'day', s.day, 'last_no', s.last_no, 'last_at', s.last_at) FROM event_series s WHERE s.id = e.series_id) AS series_state,
  (SELECT n.starts_at FROM events n WHERE n.series_id = e.series_id AND n.series_no > e.series_no ORDER BY n.series_no LIMIT 1) AS series_next`;

type SeriesState = { repeat: Repeat; active: number; day: number; last_no: number; last_at: number };
export type SeriesJson = { id: string; repeat: Repeat; active: boolean; next_starts_at: number | null };

const seriesState = (e: EventRow): SeriesState | null => (e.series_id && e.series_state ? (JSON.parse(e.series_state) as SeriesState) : null);

/** next_starts_at: bu etkinlikten sonraki tekrar (kurulduysa onun, kurulmadıysa kurulacak olanın saati); seri durduysa null. */
function seriesJson(e: EventRow, t: number): SeriesJson | null {
  const s = seriesState(e);
  if (!s) return null;
  return { id: e.series_id!, repeat: s.repeat, active: !!s.active, next_starts_at: s.active ? (e.series_next ?? nextOccurrence(s.last_at, s.repeat, s.day, t)) : null };
}

/** Etkinlik görseli adresi (oturumla okunur, yalnızca etkinliği görebilene); ?v= yeni görselde önbelleği tazeler. */
export function eventImageUrl(origin: string, id: string, version: number | null): string | null {
  return version === null || version === undefined ? null : `${origin}/events/${id}/image?v=${version}`;
}

type InviteeRow = PersonRow & { event_id: string; rsvp: Rsvp; excuse: string | null; attended: number | null; responded_at: number | null; parola_at: number | null; dispute: Dispute | null; ring_count: number; ring_at: number | null };
type GuestRow = { id: string; event_id: string; name: string; rsvp: 'going' | 'notGoing'; responded_at: number };
type CommentRow = PersonRow & { comment_id: string; event_id: string; text: string; comment_created_at: number };
type ReactionRow = { event_id: string; comment_id: string | null; kind: ReactionKind; n: number; mine: number };
type ReactorRow = PersonRow & { event_id: string; kind: ReactionKind };

/** users yalnızca etkinlik sahibine, etkinliğe verilen tepkilerde gelir (yorum tepkilerinde ve başkalarına boş). */
type ReactionSummary = Record<ReactionKind, { count: number; mine: boolean; users: PersonSummary[] }>;

export type EventInvitee = PersonSummary & {
  rsvp: Rsvp;
  excuse: string | null;
  attended: boolean | null;
  responded_at: number | null;
  /** Parolayı girdi mi: yalnızca sahibe ve kişinin kendisine; diğerlerine null. */
  parola_ok: boolean | null;
  /** Yoklama itirazı: yalnızca sahibe ve kişinin kendisine; diğerlerine null. */
  dispute: Dispute | null;
  /** Bakan kişi bu davetlinin zilini çaldırabilir mi; ring_next_at: ara dolana kadar bekleme anı, yoksa null. */
  can_ring: boolean;
  ring_next_at: number | null;
};

/** Fotoğraf kapsülü; yalnızca katılanlara, kapsül varsa ya da fotoğraf bırakılabiliyorsa. Kapalıyken fotoğraflar gelmez. */
export type CapsuleJson = { opens_at: number; add_until: number; count: number; mine: boolean; open: boolean };

export type EventJson = {
  id: string;
  owner: PersonSummary;
  my_role: 'owner' | 'invitee';
  reason: string;
  title: string;
  starts_at: number;
  location: { name: string; address: string } | null;
  details: string;
  notes: string;
  created_at: number;
  closed_at: number | null;
  needs_closing: boolean;
  invite_card_id: string | null;
  helper_organizer_id: string | null;
  /** Davet bağlantısının kodu ve adresi: yalnızca sahibe; diğerlerine null. */
  invite_code: string | null;
  invite_url: string | null;
  /** Etkinliğin parolası var mı (parolanın kendisi ya da karması asla dönmez). */
  has_parola: boolean;
  /** Parola girişinin kapandığı an (parolasızsa null). */
  parola_closes_at: number | null;
  /** Etkinlik görseli (kapak); yoksa null. */
  image_url: string | null;
  /** Bakan davetli parolayı girdi mi (sahip için hep false). */
  my_parola_ok: boolean;
  /** Tekrarlayan etkinliğin serisi; tek seferlikse null. */
  series: SeriesJson | null;
  capsule: CapsuleJson | null;
  invitees: EventInvitee[];
  counts: { going: number; not_going: number; pending: number };
  /** Davet bağlantısından uygulamasız yanıt verenler (puana ve yoklamaya girmez). */
  guests: Array<{ id: string; name: string; rsvp: 'going' | 'notGoing'; responded_at: number }>;
  guest_counts: { going: number; not_going: number };
  reactions: ReactionSummary;
  comments: Array<{ id: string; author: PersonSummary; text: string; created_at: number; reactions: ReactionSummary; can_delete: boolean }>;
  permissions: {
    can_rsvp: boolean;
    can_mark_attendance: boolean;
    can_close: boolean;
    can_delete: boolean;
    can_comment: boolean;
    can_support: boolean;
    can_react_to_comments: boolean;
    can_edit: boolean;
    can_invite: boolean;
    can_dispute: boolean;
    can_stop_series: boolean;
    can_add_capsule: boolean;
  };
};

const toBool = (v: number | null): boolean | null => (v === null || v === undefined ? null : v === 1);

function emptyReactions(): ReactionSummary {
  return {
    heart: { count: 0, mine: false, users: [] },
    like: { count: 0, mine: false, users: [] },
    eyes: { count: 0, mine: false, users: [] },
  };
}

/** Etkinliğe dahil olan (yorum yazar, yoruma tepki verir): sahip ya da "katılıyorum" deyip gelen. */
function isParticipant(ownerId: string, userId: string, inv: { rsvp: string; attended: number | null } | null | undefined): boolean {
  if (userId === ownerId) return true;
  return inv?.rsvp === 'going' && inv.attended === 1;
}

/** Etkinliğe destek tepkisi verebilir: sahip ya da "katılıyorum" deyip gelmedi işaretlenmeyen. */
function canSupport(ownerId: string, userId: string, inv: { rsvp: string; attended: number | null } | null | undefined): boolean {
  if (userId === ownerId) return true;
  return inv?.rsvp === 'going' && inv.attended !== 0;
}

/** Zili çalan yerinde sayılır: sahip ya da "geliyorum" diyen (parolalı etkinlikte parolayı girmiş). */
function canRing(e: EventRow, userId: string, inv: { rsvp: string; attended: number | null; parola_at: number | null } | null | undefined, t: number): boolean {
  if (e.closed_at !== null || e.starts_at > t || t >= e.starts_at + RING_WINDOW_MS) return false;
  return userId === e.owner_id || (inv?.rsvp === 'going' && inv.attended !== 0 && (e.parola_hash === null || inv.parola_at !== null));
}

/** Kapsüle fotoğraf bırakma süresi açık mı (kapanıştan sonra 7 gün, açılış gününden önce). */
const capsuleAddUntil = (e: EventRow) => Math.min(e.closed_at! + CAPSULE_ADD_MS, capsuleOpensAt(e.starts_at));

/** Etkinlikleri arayüzün ihtiyaç duyduğu tam biçimde kurar (kişiler, davetliler, yorumlar, tepkiler). */
async function buildEvents(db: D1Database, viewer: Viewer, rows: EventRow[], t: number): Promise<EventJson[]> {
  if (!rows.length) return [];
  const ids = JSON.stringify(rows.map((e) => e.id));
  const owners = await people(
    db,
    `SELECT ${PERSON_COLS} FROM users u WHERE u.id IN (SELECT value FROM json_each(?2))`,
    viewer.id,
    JSON.stringify([...new Set(rows.map((e) => e.owner_id))]),
  );
  const ownerById = new Map(owners.map((o) => [o.id, toSummary(viewer, o)]));
  const invitees = (await people(
    db,
    `SELECT ${PERSON_COLS}, i.event_id, i.rsvp, i.excuse, i.attended, i.responded_at, i.parola_at, i.dispute, i.ring_count, i.ring_at
     FROM event_invitees i JOIN users u ON u.id = i.user_id
     WHERE i.event_id IN (SELECT value FROM json_each(?2))
     ORDER BY i.created_at, i.rowid`,
    viewer.id,
    ids,
  )) as InviteeRow[];
  const comments = (await people(
    db,
    `SELECT ${PERSON_COLS}, c.id AS comment_id, c.event_id, c.text, c.created_at AS comment_created_at
     FROM comments c JOIN users u ON u.id = c.author_id
     WHERE c.event_id IN (SELECT value FROM json_each(?2))
       AND NOT EXISTS (SELECT 1 FROM blocks WHERE blocker_id = ?1 AND blocked_id = c.author_id)
     ORDER BY c.created_at, c.rowid`,
    viewer.id,
    ids,
  )) as CommentRow[];
  const guests = (
    await db
      .prepare(
        `SELECT id, event_id, name, rsvp, responded_at FROM event_guests
         WHERE event_id IN (SELECT value FROM json_each(?)) ORDER BY created_at, rowid`,
      )
      .bind(ids)
      .all<GuestRow>()
  ).results;
  const capsules = new Map(
    (
      await db
        .prepare(
          `SELECT event_id, COUNT(*) AS n, MAX(user_id = ?1) AS mine FROM capsule_photos
           WHERE event_id IN (SELECT value FROM json_each(?2)) AND NOT EXISTS (SELECT 1 FROM blocks WHERE blocker_id = ?1 AND blocked_id = user_id) GROUP BY event_id`,
        )
        .bind(viewer.id, ids)
        .all<{ event_id: string; n: number; mine: number }>()
    ).results.map((k) => [k.event_id, k]),
  );
  const reactions = (
    await db
      .prepare(
        `SELECT event_id, comment_id, kind, COUNT(*) AS n, MAX(user_id = ?1) AS mine FROM reactions
         WHERE event_id IN (SELECT value FROM json_each(?2)) GROUP BY event_id, comment_id, kind`,
      )
      .bind(viewer.id, ids)
      .all<ReactionRow>()
  ).results;

  const reactionsOf = new Map<string, ReactionSummary>();
  for (const r of reactions) {
    const key = r.comment_id ? `c:${r.comment_id}` : `e:${r.event_id}`;
    const sum = reactionsOf.get(key) ?? emptyReactions();
    if (isReactionKind(r.kind)) sum[r.kind] = { count: r.n, mine: !!r.mine, users: [] };
    reactionsOf.set(key, sum);
  }

  // Etkinliğe tepki verenler: yalnızca izleyenin sahibi olduğu etkinlikler için.
  const ownedIds = rows.filter((e) => e.owner_id === viewer.id).map((e) => e.id);
  if (ownedIds.length) {
    const reactors = (await people(
      db,
      `SELECT ${PERSON_COLS}, x.event_id, x.kind
       FROM reactions x JOIN users u ON u.id = x.user_id
       WHERE x.comment_id IS NULL AND x.event_id IN (SELECT value FROM json_each(?2))
       ORDER BY x.created_at, x.rowid`,
      viewer.id,
      JSON.stringify(ownedIds),
    )) as ReactorRow[];
    for (const r of reactors) {
      const sum = reactionsOf.get(`e:${r.event_id}`);
      if (sum && isReactionKind(r.kind)) sum[r.kind].users.push(toSummary(viewer, r));
    }
  }

  return rows.map((e) => {
    const isOwner = e.owner_id === viewer.id;
    const list = invitees.filter((i) => i.event_id === e.id);
    const mine = list.find((i) => i.id === viewer.id);
    const closed = e.closed_at !== null;
    const started = e.starts_at <= t;
    const counts = { going: 0, not_going: 0, pending: 0 };
    for (const i of list) {
      if (i.rsvp === 'going') counts.going++;
      else if (i.rsvp === 'notGoing') counts.not_going++;
      else counts.pending++;
    }
    const guestList = guests.filter((g) => g.event_id === e.id);
    const guestsGoing = guestList.filter((g) => g.rsvp === 'going').length;
    const participant = isParticipant(e.owner_id, viewer.id, mine);
    const series = seriesJson(e, t);
    const ringer = canRing(e, viewer.id, mine, t);
    const photos = capsules.get(e.id);
    const canAddCapsule = closed && participant && t < capsuleAddUntil(e) && (!!photos?.mine || (photos?.n ?? 0) < CAPSULE_MAX_PHOTOS);
    return {
      id: e.id,
      owner: ownerById.get(e.owner_id)!,
      my_role: isOwner ? 'owner' : 'invitee',
      reason: e.reason,
      title: e.title,
      starts_at: e.starts_at,
      location: e.location_name !== null || e.location_address !== null ? { name: e.location_name ?? '', address: e.location_address ?? '' } : null,
      details: e.details,
      notes: e.notes,
      created_at: e.created_at,
      closed_at: e.closed_at,
      needs_closing: !closed && started,
      invite_card_id: e.invite_card_id,
      helper_organizer_id: e.helper_organizer_id,
      invite_code: isOwner ? e.invite_code : null,
      invite_url: isOwner && e.invite_code ? inviteUrl(viewer.origin, e.invite_code) : null,
      has_parola: e.parola_hash !== null,
      parola_closes_at: e.parola_hash !== null ? e.starts_at + PAROLA_WINDOW_MS : null,
      image_url: eventImageUrl(viewer.origin, e.id, e.image_v),
      my_parola_ok: !isOwner && (mine?.parola_at ?? null) !== null,
      series,
      capsule:
        closed && participant && (photos || canAddCapsule)
          ? { opens_at: capsuleOpensAt(e.starts_at), add_until: capsuleAddUntil(e), count: photos?.n ?? 0, mine: !!photos?.mine, open: t >= capsuleOpensAt(e.starts_at) }
          : null,
      invitees: list.map((i) => ({
        ...toSummary(viewer, i),
        rsvp: i.rsvp,
        // Mazeret yalnızca sahibe ve yazan kişiye görünür.
        excuse: isOwner || i.id === viewer.id ? i.excuse : null,
        // Kapı Girişi: etkinlik başladıysa parolayı girmeyen "geliyorum" gelmedi sayılır; süresi içinde (PAROLA_WINDOW_MS) girince ya da
        // sahip "Geldi" işaretleyince düzelir. Kapanış aynı kuralı satıra yazar.
        attended: i.rsvp === 'going' && i.attended === null && e.parola_hash !== null && i.parola_at === null && started ? false : toBool(i.attended),
        responded_at: i.responded_at,
        parola_ok: isOwner || i.id === viewer.id ? i.parola_at !== null : null,
        dispute: isOwner || i.id === viewer.id ? i.dispute : null,
        can_ring: ringer && i.id !== viewer.id && i.rsvp === 'going' && i.attended === null && i.ring_count < RING_MAX,
        ring_next_at: i.ring_at !== null && i.ring_at + RING_GAP_MS > t ? i.ring_at + RING_GAP_MS : null,
      })),
      counts,
      guests: guestList.map(({ event_id: _, ...g }) => g),
      guest_counts: { going: guestsGoing, not_going: guestList.length - guestsGoing },
      reactions: reactionsOf.get(`e:${e.id}`) ?? emptyReactions(),
      comments: comments
        .filter((c) => c.event_id === e.id)
        .map((c) => ({
          id: c.comment_id,
          author: toSummary(viewer, c),
          text: c.text,
          created_at: c.comment_created_at,
          reactions: reactionsOf.get(`c:${c.comment_id}`) ?? emptyReactions(),
          can_delete: isOwner || c.id === viewer.id,
        })),
      permissions: {
        can_rsvp: !isOwner && !closed && !(started && e.parola_hash !== null),
        can_mark_attendance: isOwner && !closed && started,
        can_close: isOwner && !closed && started,
        can_delete: isOwner,
        can_comment: closed && participant,
        can_support: canSupport(e.owner_id, viewer.id, mine),
        can_react_to_comments: closed && participant,
        can_edit: isOwner && !closed && !started,
        can_invite: isOwner && !closed,
        can_dispute: !isOwner && closed && mine?.attended === 0 && mine.dispute === null && t <= e.closed_at! + DISPUTE_WINDOW_MS,
        can_stop_series: isOwner && !!series?.active,
        can_add_capsule: canAddCapsule,
      },
    };
  });
}

type Access = {
  event: EventRow;
  role: 'owner' | 'invitee';
  invite: { rsvp: Rsvp; attended: number | null; excuse: string | null; parola_at: number | null; dispute: Dispute | null } | null;
};

/** Etkinlik ve bakan kişinin rolü. Sahibi ya da davetlisi değilse null (dışarıya 404). */
async function access(db: D1Database, eventId: string, userId: string): Promise<Access | null> {
  if (!validId(eventId)) return null;
  const row = await db
    .prepare(
      `SELECT ${EVENT_COLS}, i.user_id AS inv_user, i.rsvp AS inv_rsvp, i.attended AS inv_attended, i.excuse AS inv_excuse, i.parola_at AS inv_parola_at, i.dispute AS inv_dispute
       FROM events e LEFT JOIN event_invitees i ON i.event_id = e.id AND i.user_id = ?2
       WHERE e.id = ?1`,
    )
    .bind(eventId, userId)
    .first<EventRow & { inv_user: string | null; inv_rsvp: Rsvp | null; inv_attended: number | null; inv_excuse: string | null; inv_parola_at: number | null; inv_dispute: Dispute | null }>();
  if (!row) return null;
  const { inv_user, inv_rsvp, inv_attended, inv_excuse, inv_parola_at, inv_dispute, ...event } = row;
  if (event.owner_id === userId) return { event, role: 'owner', invite: null };
  if (!inv_user) return null;
  return { event, role: 'invitee', invite: { rsvp: inv_rsvp ?? 'pending', attended: inv_attended, excuse: inv_excuse, parola_at: inv_parola_at, dispute: inv_dispute } };
}

async function loadOne(db: D1Database, viewer: Viewer, id: string, t: number): Promise<EventJson> {
  const row = await db.prepare(`SELECT ${EVENT_COLS} FROM events e WHERE e.id = ?`).bind(id).first<EventRow>();
  return (await buildEvents(db, viewer, [row!], t))[0];
}

/** "starts_at": unix ms (sayı) ya da saat dilimli ISO 8601 metni. */
function parseTime(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.trunc(v);
  if (typeof v === 'string' && v.trim()) return Date.parse(v);
  return NaN;
}

type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

function checkText(v: unknown, max: number, error: string): Checked<string> {
  const value = str(v).trim();
  return value.length > max ? { ok: false, error } : { ok: true, value };
}

function checkStartsAt(v: unknown, t: number): Checked<number> {
  const value = parseTime(v);
  if (Number.isNaN(value)) return { ok: false, error: 'invalid_starts_at' };
  return value < t - PAST_GRACE_MS ? { ok: false, error: 'starts_at_in_past' } : { ok: true, value };
}

function checkLocation(v: unknown): Checked<{ name: string; address: string } | null> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { ok: true, value: null };
  const l = v as Record<string, unknown>;
  const name = str(l.name).trim();
  const address = str(l.address).trim();
  if (name.length > MAX_LOCATION || address.length > MAX_LOCATION) return { ok: false, error: 'location_too_long' };
  return { ok: true, value: name || address ? { name, address } : null };
}

/** Kimlik listesi: UUID'ler, tekrarsız, en çok 200, kendisi hariç. */
function checkInvitees(raw: unknown[], meId: string): Checked<string[]> {
  if (!raw.every((v) => typeof v === 'string' && validId(v))) return { ok: false, error: 'invalid_invitees' };
  const value = [...new Set((raw as string[]).map((v) => v.toLowerCase()))];
  if (value.length > MAX_INVITEES) return { ok: false, error: 'too_many_invitees' };
  return value.includes(meId) ? { ok: false, error: 'invalid_invitees' } : { ok: true, value };
}

/** Hepsi sahibin takip ettiği (aralarında engel olmayan) kişiler mi. */
async function allFollowed(db: D1Database, meId: string, ids: string[]): Promise<boolean> {
  if (!ids.length) return true;
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM follows WHERE follower_id = ?1 AND followee_id IN (SELECT value FROM json_each(?2))
       AND NOT ${blockedBetween('?1', 'followee_id')}`,
    )
    .bind(meId, JSON.stringify(ids))
    .first<{ n: number }>();
  return (row?.n ?? 0) === ids.length;
}

/** Grup geçmişinde en çok bu kadar tekrar (haftalık seride bir yıl). */
export const SERIES_HISTORY_LIMIT = 52;

const stopSeriesStmt = (db: D1Database, seriesId: string) => db.prepare('UPDATE event_series SET active = 0 WHERE id = ?').bind(seriesId);

/** Etkinlik düzenlenirken serisinde olacaklar: durdurma, kural değişimi, seriye çevirme ya da yeni saate uyma. */
function seriesEditStmts(db: D1Database, e: EventRow, startsAt: number, repeat: Repeat | null, stop: boolean, t: number): D1PreparedStatement[] {
  if (stop) return [stopSeriesStmt(db, e.series_id!)];
  if (e.series_id) {
    // Sonraki tekrarlar son tekrarın saatini izler. Gün değişmedikçe aylık serinin asıl günü (ör. 31) korunur.
    const day = repeat || trDay(startsAt) !== trDay(e.starts_at) ? trDay(startsAt) : null;
    if (!repeat && startsAt === e.starts_at) return [];
    return [
      db
        .prepare(
          `UPDATE event_series SET repeat = COALESCE(?1, repeat), active = CASE WHEN ?1 IS NULL THEN active ELSE 1 END, day = COALESCE(?2, day), last_at = ?3, due_at = ?3
           WHERE id = ?4 AND last_no = ?5`,
        )
        .bind(repeat, day, startsAt, e.series_id, e.series_no),
    ];
  }
  if (!repeat) return [];
  const id = crypto.randomUUID();
  // Aynı anda iki istek: seri yalnızca etkinlik hâlâ tek seferlikse açılır.
  return [
    db
      .prepare(
        `INSERT INTO event_series (id, owner_id, repeat, active, day, last_no, last_at, due_at, created_at)
         SELECT ?1, owner_id, ?2, 1, ?3, 1, ?4, ?4, ?5 FROM events WHERE id = ?6 AND series_id IS NULL AND closed_at IS NULL`,
      )
      .bind(id, repeat, trDay(startsAt), startsAt, t, e.id),
    db.prepare('UPDATE events SET series_id = ?1, series_no = 1 WHERE id = ?2 AND EXISTS (SELECT 1 FROM event_series WHERE id = ?1)').bind(id, e.id),
  ];
}

const eventId = (c: Ctx) => (c.req.param('id') ?? '').toLowerCase();

export function eventRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();
  const auth = authed(now);

  // Benim etkinliklerim: düzenlediklerim ve davet edildiklerim, başlama saatine göre (yakın önce).
  r.get(
    '/',
    auth(async (c, me, t) => {
      const scope = c.req.query('scope') ?? 'all';
      if (scope !== 'all' && scope !== 'upcoming' && scope !== 'past') return fail(c, 400, 'invalid_scope');
      const filter = scope === 'upcoming' ? 'AND e.starts_at > ?2' : scope === 'past' ? 'AND e.starts_at <= ?2' : 'AND ?2 IS NOT NULL';
      // Geçmişte en yeni N etkinlik alınır, sonra yine artan sırayla döner.
      const order = scope === 'past' ? 'DESC' : 'ASC';
      const rows = (
        await c.env.DB
          .prepare(
            `SELECT ${EVENT_COLS} FROM events e
             WHERE (e.owner_id = ?1 OR EXISTS (SELECT 1 FROM event_invitees WHERE event_id = e.id AND user_id = ?1)) ${filter}
             ORDER BY e.starts_at ${order}, e.created_at ${order}, e.id ${order} LIMIT ?3`,
          )
          .bind(me.id, t, EVENT_LIST_LIMIT)
          .all<EventRow>()
      ).results;
      if (scope === 'past') rows.reverse();
      return c.json({ events: await buildEvents(c.env.DB, viewerOf(c, me), rows, t) });
    }),
  );

  r.get(
    '/:id',
    auth(async (c, me, t) => {
      const a = await access(c.env.DB, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      return c.json({ event: (await buildEvents(c.env.DB, viewerOf(c, me), [a.event], t))[0] });
    }),
  );

  // Grup geçmişi: serinin son tekrarları ve kapanmış olanlarda kim kaç kez geldi. Sahip ve bu etkinliğin davetlileri.
  r.get(
    '/:id/series',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      const series = seriesJson(a.event, t);
      if (!series) return fail(c, 404, 'no_series');
      const events = (
        await db
          .prepare(
            `SELECT e.id, e.title, e.starts_at, e.closed_at,
               (SELECT COUNT(*) FROM event_invitees i WHERE i.event_id = e.id AND i.rsvp = 'going' AND i.attended = 1) AS came,
               (SELECT COUNT(*) FROM event_invitees i WHERE i.event_id = e.id AND i.rsvp = 'going') AS going
             FROM events e WHERE e.series_id = ? ORDER BY e.series_no DESC LIMIT ?`,
          )
          .bind(series.id, SERIES_HISTORY_LIMIT)
          .all<{ id: string; title: string; starts_at: number; closed_at: number | null; came: number; going: number }>()
      ).results;
      const viewer = viewerOf(c, me);
      const rows = (await people(
        db,
        `SELECT ${PERSON_COLS}, x.invited, x.came, x.missed, x.declined FROM (
           SELECT user_id, COUNT(*) AS invited, SUM(rsvp = 'going' AND attended IS 1) AS came,
             SUM(rsvp = 'going' AND attended IS 0) AS missed, SUM(rsvp = 'notGoing') AS declined
           FROM event_invitees WHERE event_id IN (SELECT value FROM json_each(?2)) GROUP BY user_id
         ) x JOIN users u ON u.id = x.user_id ORDER BY x.came DESC, x.invited DESC, u.username`,
        me.id,
        JSON.stringify(events.filter((e) => e.closed_at !== null).map((e) => e.id)),
      )) as (PersonRow & { invited: number; came: number; missed: number; declined: number })[];
      return c.json({
        series,
        events,
        people: rows.map((p) => ({ ...toSummary(viewer, p), invited: p.invited, came: p.came, missed: p.missed, declined: p.declined })),
      });
    }),
  );

  r.post(
    '/',
    auth(async (c, me, t) => {
      const b = await body(c);
      const db = c.env.DB;
      // validateEvent ile aynı sıra: sebep, saat, geçmiş saat, davetliler, başlık.
      const reason = findReason(b.reason);
      // Geçerli anahtarlar da döner ki istemci listeyi bilsin (test bulgusu, 19 Ara).
      if (!reason) return c.json({ error: 'invalid_reason', reasons: EVENT_REASONS.map((r) => r.key) }, 400);
      const starts = checkStartsAt(b.starts_at, t);
      if (!starts.ok) return fail(c, 400, starts.error);
      const startsAt = starts.value;
      // Davetli zorunlu değil: etkinlik yalnızca davet bağlantısıyla da paylaşılabilir.
      const rawInvitees = b.invitee_ids ?? [];
      if (!Array.isArray(rawInvitees)) return fail(c, 400, 'invalid_invitees');
      const titleC = checkText(b.title, MAX_TITLE, 'title_too_long');
      if (!titleC.ok) return fail(c, 400, titleC.error);
      const detailsC = checkText(b.details, MAX_DETAILS, 'details_too_long');
      if (!detailsC.ok) return fail(c, 400, detailsC.error);
      const notesC = checkText(b.notes, MAX_NOTES, 'notes_too_long');
      if (!notesC.ok) return fail(c, 400, notesC.error);
      const locationC = checkLocation(b.location);
      if (!locationC.ok) return fail(c, 400, locationC.error);
      const title = titleC.value;
      const details = detailsC.value;
      const notes = notesC.value;
      const location = locationC.value;
      // İsteğe bağlı etkinlik parolası (null, "" ya da yok → parolasız).
      const parolaRaw = b.parola;
      let parola: string | null = null;
      if (parolaRaw !== undefined && parolaRaw !== null && parolaRaw !== '') {
        if (typeof parolaRaw !== 'string') return fail(c, 400, 'invalid_parola');
        parola = parolaRaw.trim();
        if (parola.length < MIN_PAROLA) return fail(c, 400, 'parola_too_short');
        if (parola.length > MAX_PAROLA) return fail(c, 400, 'parola_too_long');
      }

      // Tekrar kuralı (Premium): null ya da yok → tek seferlik.
      const repeat = b.repeat ?? null;
      if (repeat !== null && !isRepeat(repeat)) return fail(c, 400, 'invalid_repeat');

      // Davetliler: geçerli kimlik, kendisi değil ve sahibin takip ettiği kişi.
      const invitees = checkInvitees(rawInvitees, me.id);
      if (!invitees.ok) return fail(c, 400, invitees.error);
      const inviteeIds = invitees.value;
      if (!(await allFollowed(db, me.id, inviteeIds))) return fail(c, 400, 'invalid_invitees');

      // Premium: kilitli sebep ve davet kartı.
      const cardRaw = b.invite_card_id;
      const cardId = cardRaw === undefined || cardRaw === null || cardRaw === '' ? null : str(cardRaw);
      if (cardRaw !== undefined && cardRaw !== null && cardRaw !== '' && typeof cardRaw !== 'string') return fail(c, 400, 'invalid_invite_card');
      const status = await premiumStatus(db, me, t);
      if (!status.premium && (reason.premium || cardId !== null || repeat !== null)) return fail(c, 403, 'premium_required');
      if (cardId !== null && !isCardForReason(cardId, reason.key)) return fail(c, 400, 'invalid_invite_card');

      const wait = await hitWindow(db, `event:create:u:${me.id}`, t, EVENTS_PER_HOUR, 60 * 60_000);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);

      // Aylık hak (Türkiye saatine göre takvim ayı). Oluşturma sayılır; silmek geri vermez.
      const period = periodOf(t);
      if (!(await reserveQuota(db, me.id, period, status.premium ? null : FREE_MONTHLY_EVENT_LIMIT))) {
        return c.json({ error: 'monthly_limit_reached', resets_at: nextPeriodStart(t) }, 403);
      }

      const id = crypto.randomUUID();
      const parolaHash = parola === null ? null : await hashPassword(parola, iterationsFrom(c.env.PBKDF2_ITERATIONS));
      const seriesId = repeat === null ? null : crypto.randomUUID();
      const stmts = seriesId && repeat ? [insertSeriesStmt(db, { id: seriesId, ownerId: me.id, repeat, startsAt }, t)] : [];
      stmts.push(
        db
          .prepare(
            `INSERT INTO events (id, owner_id, reason, title, starts_at, location_name, location_address, details, notes, created_at, closed_at, invite_card_id, helper_organizer_id, invite_code, parola_hash, series_id, series_no)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, NULL, ?, ?, ?)`,
          )
          .bind(id, me.id, reason.key, title || reason.label, startsAt, location?.name ?? null, location?.address ?? null, details, notes, t, cardId, parolaHash, seriesId, seriesId ? 1 : null),
      );
      if (inviteeIds.length) {
        stmts.push(
          db
            .prepare("INSERT INTO event_invitees (event_id, user_id, rsvp, created_at) SELECT ?1, value, 'pending', ?3 FROM json_each(?2) ORDER BY key")
            .bind(id, JSON.stringify(inviteeIds), t),
          notifyStmt(db, inviteeIds, 'event_invite', { event: id, by: me.id }, t),
        );
      }
      try {
        await db.batch(stmts);
      } catch (e) {
        // Etkinlik yazılamadıysa ayrılan hak geri verilir.
        await db.prepare('UPDATE event_quota SET used = used - 1 WHERE user_id = ? AND period = ? AND used > 0').bind(me.id, period).run();
        throw e;
      }
      pushLater(c, inviteeIds, 'event_invite', { event: id, by: me.id });
      return c.json({ event: await loadOne(db, viewerOf(c, me), id, t) }, 201);
    }),
  );

  // Sahip, etkinlik başlamadan düzenler. Yalnızca gönderilen alanlar değişir; yanıtlar korunur.
  r.patch(
    '/:id',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'owner') return fail(c, 403, 'not_owner');
      const b = await body(c);
      const repeat = b.repeat;
      if (repeat !== undefined && repeat !== null && !isRepeat(repeat)) return fail(c, 400, 'invalid_repeat');
      const state = seriesState(a.event);
      const stop = repeat === null && !!state?.active;
      // Yalnızca durdurma: etkinlik başlamış ya da kapanmış olsa da olur, Premium gerekmez.
      if (stop && Object.keys(b).length === 1) {
        await stopSeriesStmt(db, a.event.series_id!).run();
        return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
      }
      if (a.event.closed_at !== null) return fail(c, 409, 'event_closed');
      if (a.event.starts_at <= t) return fail(c, 409, 'already_started');
      const next = { ...a.event };
      if (b.starts_at !== undefined) {
        const v = checkStartsAt(b.starts_at, t);
        if (!v.ok) return fail(c, 400, v.error);
        next.starts_at = v.value;
      }
      if (b.title !== undefined) {
        const v = checkText(b.title, MAX_TITLE, 'title_too_long');
        if (!v.ok) return fail(c, 400, v.error);
        next.title = v.value || findReason(a.event.reason)?.label || a.event.title;
      }
      if (b.details !== undefined) {
        const v = checkText(b.details, MAX_DETAILS, 'details_too_long');
        if (!v.ok) return fail(c, 400, v.error);
        next.details = v.value;
      }
      if (b.notes !== undefined) {
        const v = checkText(b.notes, MAX_NOTES, 'notes_too_long');
        if (!v.ok) return fail(c, 400, v.error);
        next.notes = v.value;
      }
      if (b.location !== undefined) {
        const v = checkLocation(b.location);
        if (!v.ok) return fail(c, 400, v.error);
        next.location_name = v.value?.name ?? null;
        next.location_address = v.value?.address ?? null;
      }
      const moved = next.starts_at !== a.event.starts_at || next.location_name !== a.event.location_name || next.location_address !== a.event.location_address;
      const changed = moved || next.title !== a.event.title || next.details !== a.event.details || next.notes !== a.event.notes;
      // Aynı kuralı yeniden göndermek değişiklik sayılmaz (düzenleme formu hep gönderebilir).
      const newRepeat = repeat && !(state?.active && state.repeat === repeat) ? repeat : null;
      if (newRepeat && !(await premiumStatus(db, me, t)).premium) return fail(c, 403, 'premium_required');
      if (changed || newRepeat || stop) {
        const wait = await hitWindow(db, `event:edit:u:${me.id}`, t, EDITS_PER_HOUR, 60 * 60_000);
        if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);
        const [res] = await db.batch([
          db
            .prepare(
              `UPDATE events SET title = ?, starts_at = ?, location_name = ?, location_address = ?, details = ?, notes = ?
               WHERE id = ? AND closed_at IS NULL`,
            )
            .bind(next.title, next.starts_at, next.location_name, next.location_address, next.details, next.notes, a.event.id),
          ...seriesEditStmts(db, a.event, next.starts_at, newRepeat, stop, t),
        ]);
        if (res.meta.changes === 0) return fail(c, 409, 'event_closed');
      }
      if (moved) {
        const ids = (await db.prepare('SELECT user_id FROM event_invitees WHERE event_id = ?').bind(a.event.id).all<{ user_id: string }>()).results.map((i) => i.user_id);
        await notify(db, ids, 'event_updated', { event: a.event.id, by: me.id }, t);
        pushLater(c, ids, 'event_updated', { event: a.event.id, by: me.id });
      }
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Sahip sonradan davetli ekler. Zaten davetli olanlar yok sayılır.
  r.post(
    '/:id/invitees',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'owner') return fail(c, 403, 'not_owner');
      if (a.event.closed_at !== null) return fail(c, 409, 'event_closed');
      const b = await body(c);
      if (!Array.isArray(b.invitee_ids) || !b.invitee_ids.length) return fail(c, 400, 'invalid_invitees');
      const ids = checkInvitees(b.invitee_ids, me.id);
      if (!ids.ok) return fail(c, 400, ids.error);
      const current = new Set(
        (await db.prepare('SELECT user_id FROM event_invitees WHERE event_id = ?').bind(a.event.id).all<{ user_id: string }>()).results.map((i) => i.user_id),
      );
      const fresh = ids.value.filter((id) => !current.has(id));
      if (fresh.length) {
        if (!(await allFollowed(db, me.id, fresh))) return fail(c, 400, 'invalid_invitees');
        if (current.size + fresh.length > MAX_INVITEES) return fail(c, 400, 'too_many_invitees');
        // Sınır ve kapanış yazarken yeniden denetlenir; bildirim yalnızca gerçekten eklenenlere gider.
        const added = (
          await db
            .prepare(
              `INSERT OR IGNORE INTO event_invitees (event_id, user_id, rsvp, created_at)
               SELECT ?1, value, 'pending', ?3 FROM json_each(?2)
               WHERE (SELECT closed_at FROM events WHERE id = ?1) IS NULL
                 AND (SELECT COUNT(*) FROM event_invitees WHERE event_id = ?1) + ?4 <= ?5
               ORDER BY key RETURNING user_id`,
            )
            .bind(a.event.id, JSON.stringify(fresh), t, fresh.length, MAX_INVITEES)
            .all<{ user_id: string }>()
        ).results.map((i) => i.user_id);
        await notify(db, added, 'event_invite', { event: a.event.id, by: me.id }, t);
        pushLater(c, added, 'event_invite', { event: a.event.id, by: me.id });
      }
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Davet bağlantısı: kod varsa aynısı döner. DELETE kodu iptal eder (eski bağlantı artık açılmaz).
  r.post(
    '/:id/invite-link',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'owner') return fail(c, 403, 'not_owner');
      if (a.event.closed_at !== null) return fail(c, 409, 'event_closed');
      if (a.event.invite_code === null) {
        await db
          .prepare('UPDATE events SET invite_code = ? WHERE id = ? AND invite_code IS NULL AND closed_at IS NULL')
          .bind(newInviteCode(), a.event.id)
          .run();
      }
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  r.delete(
    '/:id/invite-link',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'owner') return fail(c, 403, 'not_owner');
      await db.prepare('UPDATE events SET invite_code = NULL WHERE id = ?').bind(a.event.id).run();
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Üye, bağlantıdaki kodla davetli olur.
  r.post(
    '/join',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const code = str((await body(c)).code).trim();
      const key = `davet-kod:ip:${clientIp(c)}`;
      const wait = await windowLeft(db, key, t, INVALID_CODES_PER_HOUR);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);
      const ev = INVITE_CODE_RE.test(code)
        ? await db
            .prepare(
              `SELECT e.id, e.owner_id, e.closed_at,
                 EXISTS (SELECT 1 FROM event_invitees WHERE event_id = e.id AND user_id = ?2) AS invited,
                 ${blockedBetween('e.owner_id', '?2')} AS blocked
               FROM events e WHERE e.invite_code = ?1`,
            )
            .bind(code, me.id)
            .first<{ id: string; owner_id: string; closed_at: number | null; invited: number; blocked: number }>()
        : null;
      if (!ev || ev.blocked) {
        await hitWindow(db, key, t, INVALID_CODES_PER_HOUR, 60 * 60_000);
        return fail(c, 404, 'invalid_invite_code');
      }
      if (ev.owner_id !== me.id && !ev.invited) {
        if (ev.closed_at !== null) return fail(c, 409, 'event_closed');
        await db
          .prepare(
            `INSERT OR IGNORE INTO event_invitees (event_id, user_id, rsvp, created_at)
             SELECT ?1, ?2, 'pending', ?3 WHERE (SELECT closed_at FROM events WHERE id = ?1) IS NULL
               AND (SELECT COUNT(*) FROM event_invitees WHERE event_id = ?1) < ?4`,
          )
          .bind(ev.id, me.id, t, MAX_INVITEES)
          .run();
        if (!(await access(db, ev.id, me.id))) return fail(c, 409, 'event_full');
      }
      return c.json({ event: await loadOne(db, viewerOf(c, me), ev.id, t) });
    }),
  );

  // Sahip, uygulamasız bir yanıtı kaldırır.
  r.delete(
    '/:id/guests/:guestId',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'owner') return fail(c, 403, 'not_owner');
      const res = await db
        .prepare('DELETE FROM event_guests WHERE id = ? AND event_id = ?')
        .bind((c.req.param('guestId') ?? '').toLowerCase(), a.event.id)
        .run();
      if (res.meta.changes === 0) return fail(c, 404, 'guest_not_found');
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Yoklamaya itiraz: "gelmedi" işaretlenen davetli, kapanıştan sonra 7 gün içinde bir kez.
  r.post(
    '/:id/dispute',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (!a.invite) return fail(c, 403, 'not_invited');
      if (a.event.closed_at === null) return fail(c, 409, 'event_not_closed');
      if (a.invite.dispute !== null) return fail(c, 409, 'already_disputed');
      if (a.invite.attended !== 0 || t > a.event.closed_at + DISPUTE_WINDOW_MS) return fail(c, 409, 'not_disputable');
      const res = await db
        .prepare("UPDATE event_invitees SET dispute = 'open', dispute_at = ? WHERE event_id = ? AND user_id = ? AND dispute IS NULL AND attended = 0")
        .bind(t, a.event.id, me.id)
        .run();
      if (res.meta.changes === 0) return fail(c, 409, 'already_disputed');
      await notify(db, a.event.owner_id, 'event_dispute', { event: a.event.id, by: me.id }, t);
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Sahip itirazı sonuçlandırır; kabulde kişi "geldi" sayılır (puan kendiliğinden düzelir).
  r.post(
    '/:id/dispute/:userId',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'owner') return fail(c, 403, 'not_owner');
      const { accept } = await body(c);
      if (typeof accept !== 'boolean') return fail(c, 400, 'invalid_accept');
      const userId = (c.req.param('userId') ?? '').toLowerCase();
      const res = await db
        .prepare(
          `UPDATE event_invitees SET dispute = ?1, attended = CASE WHEN ?1 = 'accepted' THEN 1 ELSE attended END
           WHERE event_id = ?2 AND user_id = ?3 AND dispute = 'open'`,
        )
        .bind(accept ? 'accepted' : 'rejected', a.event.id, userId)
        .run();
      if (res.meta.changes === 0) return fail(c, 409, 'no_dispute');
      await notify(db, userId, 'event_dispute_result', { event: a.event.id, by: me.id, accepted: accept }, t);
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Yalnızca sahip siler. Kapanmamış etkinlik silinirse davetlilere iptal bildirimi gider.
  r.delete(
    '/:id',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'owner') return fail(c, 403, 'not_owner');
      // Tek tekrar silinince seri sürer: son tekrarsa sonrakine kopyalanacaklar önce saklanır.
      const stmts = a.event.series_id ? keepTemplateStmts(db, a.event.id, a.event.series_id, a.event.series_no!) : [];
      stmts.push(db.prepare('DELETE FROM events WHERE id = ?').bind(a.event.id));
      let invitees: string[] = [];
      if (a.event.closed_at === null) {
        invitees = (await db.prepare('SELECT user_id FROM event_invitees WHERE event_id = ?').bind(a.event.id).all<{ user_id: string }>()).results.map((i) => i.user_id);
        if (invitees.length) stmts.push(notifyStmt(db, invitees, 'event_cancelled', { title: a.event.title, by: me.id }, t));
      }
      await db.batch(stmts);
      pushLater(c, invitees, 'event_cancelled', { event: a.event.id, title: a.event.title, by: me.id });
      return c.json({ ok: true });
    }),
  );

  // Davetli kendi yanıtını verir. Kapanınca değişmez; parolalı etkinlikte başlayınca kilitlenir (yoklama
  // cezasından "Gelemem" diyerek kaçılmasın; gelen parolayı girer).
  r.post(
    '/:id/rsvp',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'invitee' || !a.invite) return fail(c, 403, 'not_invited');
      if (a.event.closed_at !== null) return fail(c, 409, 'event_closed');
      if (a.event.parola_hash !== null && a.event.starts_at <= t) return fail(c, 409, 'rsvp_locked');
      const b = await body(c);
      const rsvp = b.rsvp;
      if (rsvp !== 'going' && rsvp !== 'notGoing') return fail(c, 400, 'invalid_rsvp');
      if (b.excuse !== undefined && b.excuse !== null && typeof b.excuse !== 'string') return fail(c, 400, 'invalid_excuse');
      const excuse = str(b.excuse).trim();
      if (excuse.length > MAX_EXCUSE) return fail(c, 400, 'excuse_too_long');
      const res = await db
        .prepare(
          `UPDATE event_invitees SET rsvp = ?1, excuse = ?2, attended = CASE WHEN ?1 = 'going' THEN attended ELSE NULL END, responded_at = ?3
           WHERE event_id = ?4 AND user_id = ?5 AND (SELECT closed_at FROM events WHERE id = ?4) IS NULL`,
        )
        .bind(rsvp, rsvp === 'notGoing' && excuse ? excuse : null, t, a.event.id, me.id)
        .run();
      if (res.meta.changes === 0) return fail(c, 409, 'event_closed');
      // Sahibe yalnızca yanıt değişince bildirim gider (aynı yanıtı tekrar vermek bildirim üretmez).
      if (a.invite.rsvp !== rsvp) {
        await notify(db, a.event.owner_id, 'event_rsvp', { event: a.event.id, by: me.id, rsvp }, t);
        pushLater(c, a.event.owner_id, 'event_rsvp', { event: a.event.id, by: me.id, rsvp });
      }
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Sahip, etkinlik saati geldikten sonra "katılıyorum" diyenlerin gelip gelmediğini işaretler.
  r.post(
    '/:id/attendance',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'owner') return fail(c, 403, 'not_owner');
      if (a.event.closed_at !== null) return fail(c, 409, 'event_closed');
      if (a.event.starts_at > t) return fail(c, 409, 'not_started');
      const b = await body(c);
      const attended = b.attended;
      if (attended !== true && attended !== false && attended !== null) return fail(c, 400, 'invalid_attended');
      const userId = str(b.user_id).toLowerCase();
      const inv = validId(userId)
        ? await db.prepare('SELECT rsvp FROM event_invitees WHERE event_id = ? AND user_id = ?').bind(a.event.id, userId).first<{ rsvp: Rsvp }>()
        : null;
      if (!inv) return fail(c, 400, 'invalid_invitee');
      if (inv.rsvp !== 'going') return fail(c, 409, 'not_going');
      const res = await db
        .prepare(
          `UPDATE event_invitees SET attended = ?1 WHERE event_id = ?2 AND user_id = ?3 AND rsvp = 'going'
           AND (SELECT closed_at FROM events WHERE id = ?2) IS NULL`,
        )
        .bind(attended === null ? null : attended ? 1 : 0, a.event.id, userId)
        .run();
      if (res.meta.changes === 0) return fail(c, 409, 'event_closed');
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Gecikenin zilini çaldırır: "geliyorum" deyip gelmiş görünmeyen davetliye bildirim gider.
  r.post(
    '/:id/ring/:userId',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.event.closed_at !== null) return fail(c, 409, 'event_closed');
      if (a.event.starts_at > t) return fail(c, 409, 'not_started');
      if (t >= a.event.starts_at + RING_WINDOW_MS) return fail(c, 409, 'ring_closed');
      if (!canRing(a.event, me.id, a.invite, t)) return fail(c, 403, 'cannot_ring');
      const userId = (c.req.param('userId') ?? '').toLowerCase();
      const inv =
        validId(userId) && userId !== me.id
          ? await db
              .prepare('SELECT rsvp, attended, ring_count, ring_at FROM event_invitees WHERE event_id = ? AND user_id = ?')
              .bind(a.event.id, userId)
              .first<{ rsvp: Rsvp; attended: number | null; ring_count: number; ring_at: number | null }>()
          : null;
      if (!inv) return fail(c, 400, 'invalid_invitee');
      if (inv.rsvp !== 'going') return fail(c, 409, 'not_going');
      if (inv.attended !== null) return fail(c, 409, 'not_late');
      if (inv.ring_count >= RING_MAX) return fail(c, 409, 'ring_limit');
      const wait = inv.ring_at === null ? 0 : inv.ring_at + RING_GAP_MS - t;
      if (wait > 0) return fail(c, 429, 'ring_too_soon', wait);
      // Aynı anda iki kişi çalarsa yalnızca biri geçer.
      const res = await db
        .prepare(
          `UPDATE event_invitees SET ring_count = ring_count + 1, ring_at = ?1
           WHERE event_id = ?2 AND user_id = ?3 AND rsvp = 'going' AND attended IS NULL AND ring_count = ?4
             AND (SELECT closed_at FROM events WHERE id = ?2) IS NULL`,
        )
        .bind(t, a.event.id, userId, inv.ring_count)
        .run();
      if (res.meta.changes === 0) return fail(c, 429, 'ring_too_soon', RING_GAP_MS);
      await notify(db, userId, 'event_ring', { event: a.event.id, by: me.id }, t);
      pushLater(c, userId, 'event_ring', { event: a.event.id, by: me.id });
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Fotoğraf kapsülü. Katılan, kapanıştan sonra 7 gün içinde bir fotoğraf bırakır (yenisi eskisinin yerine geçer).
  r.put(
    '/:id/capsule',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.event.closed_at === null) return fail(c, 409, 'event_not_closed');
      if (!isParticipant(a.event.owner_id, me.id, a.invite)) return fail(c, 403, 'not_participant');
      if (t >= capsuleAddUntil(a.event)) return fail(c, 409, 'capsule_closed');
      const { data } = await body(c);
      if (typeof data !== 'string' || data.length > Math.ceil((CAPSULE_MAX_BYTES * 4) / 3) + 64) return fail(c, 400, 'invalid_image');
      const bytes = decodeBase64(data);
      if (!bytes || !isJpeg(bytes) || bytes.length > CAPSULE_MAX_BYTES) return fail(c, 400, 'invalid_image');
      const wait = await hitWindow(db, `capsule:u:${me.id}`, t, CAPSULE_UPLOADS_PER_HOUR, 60 * 60_000);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);
      const [res] = await db.batch([
        db
          .prepare(
            `INSERT INTO capsule_photos (id, event_id, user_id, data, created_at)
             SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM capsule_photos WHERE event_id = ?2 AND user_id <> ?3) < ?6
             ON CONFLICT(event_id, user_id) DO UPDATE SET id = ?1, data = ?4, created_at = ?5`,
          )
          .bind(crypto.randomUUID(), a.event.id, me.id, bytesToBase64(bytes), t, CAPSULE_MAX_PHOTOS),
        db.prepare('INSERT OR IGNORE INTO event_capsules (event_id, opens_at) VALUES (?, ?)').bind(a.event.id, capsuleOpensAt(a.event.starts_at)),
      ]);
      if (res.meta.changes === 0) return fail(c, 409, 'capsule_full');
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Kendi fotoğrafını geri alır (kapsül kapalıyken de açıkken de).
  r.delete(
    '/:id/capsule',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      await db.prepare('DELETE FROM capsule_photos WHERE event_id = ? AND user_id = ?').bind(a.event.id, me.id).run();
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  /** Açılmış kapsülü yalnızca katılanlar görür. */
  const openCapsule = async (c: Ctx, meId: string, t: number): Promise<{ a: Access } | { error: Response }> => {
    const a = await access(c.env.DB, eventId(c), meId);
    if (!a) return { error: fail(c, 404, 'event_not_found') };
    if (!isParticipant(a.event.owner_id, meId, a.invite)) return { error: fail(c, 403, 'not_participant') };
    if (t < capsuleOpensAt(a.event.starts_at)) return { error: fail(c, 409, 'capsule_sealed') };
    return { a };
  };

  r.get(
    '/:id/capsule',
    auth(async (c, me, t) => {
      const o = await openCapsule(c, me.id, t);
      if ('error' in o) return o.error;
      const viewer = viewerOf(c, me);
      const rows = (await people(
        c.env.DB,
        `SELECT ${PERSON_COLS}, p.id AS photo_id FROM capsule_photos p JOIN users u ON u.id = p.user_id
         WHERE p.event_id = ?2 AND NOT EXISTS (SELECT 1 FROM blocks WHERE blocker_id = ?1 AND blocked_id = p.user_id)
         ORDER BY p.created_at, p.rowid`,
        me.id,
        o.a.event.id,
      )) as (PersonRow & { photo_id: string })[];
      return c.json({
        photos: rows.map((p) => ({
          id: p.photo_id,
          by: toSummary(viewer, p),
          url: `${viewer.origin}/events/${o.a.event.id}/capsule/${p.photo_id}`,
          can_delete: p.id === me.id || o.a.role === 'owner',
        })),
      });
    }),
  );

  r.get(
    '/:id/capsule/:photoId',
    auth(async (c, me, t) => {
      const o = await openCapsule(c, me.id, t);
      if ('error' in o) return o.error;
      const row = await c.env.DB
        .prepare(
          `SELECT data FROM capsule_photos WHERE id = ?1 AND event_id = ?2
           AND NOT EXISTS (SELECT 1 FROM blocks WHERE blocker_id = ?3 AND blocked_id = user_id)`,
        )
        .bind((c.req.param('photoId') ?? '').toLowerCase(), o.a.event.id, me.id)
        .first<{ data: string }>();
      if (!row) return fail(c, 404, 'image_not_found');
      const bytes = decodeBase64(row.data)!;
      return new Response(bytes, {
        status: 200,
        headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(bytes.length), 'Cache-Control': `private, max-age=${EVENT_IMAGE_CACHE_SECONDS}` },
      });
    }),
  );

  // Açılmış kapsülden fotoğrafı bırakan ya da etkinlik sahibi siler.
  r.delete(
    '/:id/capsule/:photoId',
    auth(async (c, me, t) => {
      const o = await openCapsule(c, me.id, t);
      if ('error' in o) return o.error;
      const res = await c.env.DB
        .prepare('DELETE FROM capsule_photos WHERE id = ?1 AND event_id = ?2 AND (user_id = ?3 OR ?4 = 1)')
        .bind((c.req.param('photoId') ?? '').toLowerCase(), o.a.event.id, me.id, o.a.role === 'owner' ? 1 : 0)
        .run();
      if (res.meta.changes === 0) return fail(c, 404, 'image_not_found');
      return c.json({ event: await loadOne(c.env.DB, viewerOf(c, me), o.a.event.id, t) });
    }),
  );

  // Davetli, etkinlik başladıktan sonra sahibin verdiği parolayı girer. Doğruysa girdiği an kaydedilir ve
  // "geldi" işaretlenir (katılıyorum dememişse yanıtı da "katılıyorum" olur). Zaten girdiyse yine 200.
  r.post(
    '/:id/parola',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'invitee' || !a.invite) return fail(c, 403, 'not_invited');
      if (a.event.parola_hash === null) return fail(c, 409, 'no_parola');
      if (a.event.closed_at !== null) return fail(c, 409, 'event_closed');
      if (a.event.starts_at > t) return fail(c, 409, 'not_started');
      if (a.invite.parola_at !== null) return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
      if (t >= a.event.starts_at + PAROLA_WINDOW_MS) return fail(c, 409, 'parola_closed');
      const b = await body(c);
      if (typeof b.parola !== 'string' || !b.parola.trim()) return fail(c, 400, 'invalid_parola');
      const key = `event:parola:${a.event.id}:${me.id}`;
      const wait = await remainingLock(db, key, t);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);
      const ok = await verifyPassword(b.parola.trim().slice(0, MAX_PAROLA), a.event.parola_hash);
      if (!ok) {
        await recordFailure(db, key, t, PAROLA_FREE_FAILS);
        return fail(c, 403, 'wrong_parola');
      }
      await clearAttempts(db, key);
      const res = await db
        .prepare(
          `UPDATE event_invitees SET parola_at = ?1, attended = 1, rsvp = 'going', excuse = NULL,
             responded_at = CASE WHEN rsvp = 'going' THEN responded_at ELSE ?1 END
           WHERE event_id = ?2 AND user_id = ?3 AND parola_at IS NULL AND (SELECT closed_at FROM events WHERE id = ?2) IS NULL`,
        )
        .bind(t, a.event.id, me.id)
        .run();
      if (res.meta.changes > 0 && a.invite.rsvp !== 'going') {
        await notify(db, a.event.owner_id, 'event_rsvp', { event: a.event.id, by: me.id, rsvp: 'going' }, t);
        pushLater(c, a.event.owner_id, 'event_rsvp', { event: a.event.id, by: me.id, rsvp: 'going' });
      }
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Yoklamayı bitirir: "katılıyorum" deyip işaretlenmeyenler geldi sayılır; parolalı etkinlikte parolayı
  // girmemiş olan gelmedi sayılır. Kapanınca yanıt/yoklama donar.
  r.post(
    '/:id/close',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'owner') return fail(c, 403, 'not_owner');
      if (a.event.closed_at !== null) return fail(c, 409, 'event_closed');
      if (a.event.starts_at > t) return fail(c, 409, 'not_started');
      // Kapanış ve işaretsizlerin "geldi" sayılması tek işlemde (arada gelen yanıt ya da yarım kalan
      // yazım kapalı etkinlikte işaretsiz "katılıyorum" bırakmasın). Aynı anda iki kapatma: yalnızca biri geçer.
      const [res] = await db.batch([
        db.prepare('UPDATE events SET closed_at = ? WHERE id = ? AND closed_at IS NULL').bind(t, a.event.id),
        db
          .prepare("UPDATE event_invitees SET attended = CASE WHEN ?2 = 1 AND parola_at IS NULL THEN 0 ELSE 1 END WHERE event_id = ?1 AND rsvp = 'going' AND attended IS NULL")
          .bind(a.event.id, a.event.parola_hash === null ? 0 : 1),
      ]);
      if (res.meta.changes === 0) return fail(c, 409, 'event_closed');
      const came = (
        await db
          .prepare("SELECT user_id FROM event_invitees WHERE event_id = ? AND rsvp = 'going' AND attended = 1")
          .bind(a.event.id)
          .all<{ user_id: string }>()
      ).results;
      await notify(db, came.map((p) => p.user_id), 'event_closed', { event: a.event.id, by: me.id }, t);
      const made = a.event.series_id ? await nextAfterClose(db, a.event.series_id, t) : null;
      if (made) later(c, pushInvites(c.env, made));
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Kapanmış etkinliğe katılanlar (sahip ya da gelen) yorum yazar.
  r.post(
    '/:id/comments',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.event.closed_at === null) return fail(c, 409, 'event_not_closed');
      if (!isParticipant(a.event.owner_id, me.id, a.invite)) return fail(c, 403, 'not_participant');
      const b = await body(c);
      const text = str(b.text).trim();
      if (!text) return fail(c, 400, 'empty_comment');
      if (text.length > MAX_COMMENT) return fail(c, 400, 'comment_too_long');
      const wait = await hitWindow(db, `comment:u:${me.id}`, t, COMMENTS_PER_HOUR, 60 * 60_000);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);
      await db
        .prepare('INSERT INTO comments (id, event_id, author_id, text, created_at) VALUES (?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), a.event.id, me.id, text, t)
        .run();
      // Sahip ve diğer katılanlara bildirim (yazan hariç).
      const others = (
        await db
          .prepare("SELECT user_id FROM event_invitees WHERE event_id = ? AND rsvp = 'going' AND attended = 1 AND user_id <> ?")
          .bind(a.event.id, me.id)
          .all<{ user_id: string }>()
      ).results.map((x) => x.user_id);
      if (a.event.owner_id !== me.id) others.unshift(a.event.owner_id);
      await notify(db, others, 'event_comment', { event: a.event.id, by: me.id }, t);
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) }, 201);
    }),
  );

  // Yorumu yazan ya da etkinlik sahibi siler.
  r.delete(
    '/:id/comments/:commentId',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      const commentId = (c.req.param('commentId') ?? '').toLowerCase();
      const row = validId(commentId)
        ? await db.prepare('SELECT author_id FROM comments WHERE id = ? AND event_id = ?').bind(commentId, a.event.id).first<{ author_id: string }>()
        : null;
      if (!row) return fail(c, 404, 'comment_not_found');
      if (row.author_id !== me.id && a.event.owner_id !== me.id) return fail(c, 403, 'cannot_delete_comment');
      await db.prepare('DELETE FROM comments WHERE id = ?').bind(commentId).run();
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Tepki ver (tek seferlik: her şeye bir kez, sonra değiştirme/geri alma yok → 409 already_reacted). comment_id yoksa etkinliğe (canSupport), varsa yoruma (kapanmış etkinlikte katılanlar).
  r.post(
    '/:id/reactions',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      const b = await body(c);
      if (!isReactionKind(b.kind)) return fail(c, 400, 'invalid_reaction');
      const kind = b.kind;
      const commentRaw = b.comment_id;
      if (commentRaw === undefined || commentRaw === null) {
        if (!canSupport(a.event.owner_id, me.id, a.invite)) return fail(c, 403, 'not_participant');
        const had = await db
          .prepare('SELECT 1 FROM reactions WHERE event_id = ? AND comment_id IS NULL AND user_id = ?')
          .bind(a.event.id, me.id)
          .first();
        if (had) return fail(c, 409, 'already_reacted');
        const ins = await db
          .prepare('INSERT OR IGNORE INTO reactions (id, event_id, comment_id, user_id, kind, created_at) VALUES (?, ?, NULL, ?, ?, ?)')
          .bind(crypto.randomUUID(), a.event.id, me.id, kind, t)
          .run();
        // Sahibine bildirim: "<Ad> kalp bıraktı" / "beğendi" / "göz attı 👀".
        if (ins.meta.changes > 0 && me.id !== a.event.owner_id) {
          await notify(db, a.event.owner_id, 'event_reaction', { event: a.event.id, by: me.id, kind }, t);
          pushLater(c, a.event.owner_id, 'event_reaction', { event: a.event.id, by: me.id, kind });
        }
      } else {
        if (a.event.closed_at === null) return fail(c, 409, 'event_not_closed');
        if (!isParticipant(a.event.owner_id, me.id, a.invite)) return fail(c, 403, 'not_participant');
        const commentId = str(commentRaw).toLowerCase();
        const exists = validId(commentId)
          ? await db.prepare('SELECT 1 FROM comments WHERE id = ? AND event_id = ?').bind(commentId, a.event.id).first()
          : null;
        if (!exists) return fail(c, 404, 'comment_not_found');
        const had = await db.prepare('SELECT 1 FROM reactions WHERE comment_id = ? AND user_id = ?').bind(commentId, me.id).first();
        if (had) return fail(c, 409, 'already_reacted');
        await db
          .prepare('INSERT OR IGNORE INTO reactions (id, event_id, comment_id, user_id, kind, created_at) VALUES (?, ?, ?, ?, ?, ?)')
          .bind(crypto.randomUUID(), a.event.id, commentId, me.id, kind, t)
          .run();
      }
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Etkinlik görseli (kapak): yalnızca sahip yükler/siler; etkinliği gören herkes okur (diğerlerine 404).
  r.put(
    '/:id/image',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'owner') return fail(c, 403, 'not_owner');
      const b = await body(c);
      if (typeof b.data !== 'string') return fail(c, 400, 'invalid_image');
      if (b.data.length > Math.ceil((EVENT_IMAGE_MAX_BYTES * 4) / 3) + 64) return fail(c, 400, 'invalid_image');
      const bytes = decodeBase64(b.data);
      if (!bytes || !isJpeg(bytes) || bytes.length > EVENT_IMAGE_MAX_BYTES) return fail(c, 400, 'invalid_image');
      const wait = await hitWindow(db, `event-image:u:${me.id}`, t, EVENT_IMAGE_UPLOADS_PER_HOUR, 60 * 60_000);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);
      const version = Math.max(t, (a.event.image_v ?? 0) + 1);
      await db
        .prepare(
          `INSERT INTO event_images (event_id, data, updated_at) VALUES (?1, ?2, ?3)
           ON CONFLICT(event_id) DO UPDATE SET data = ?2, updated_at = ?3`,
        )
        .bind(a.event.id, bytesToBase64(bytes), version)
        .run();
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  r.delete(
    '/:id/image',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'owner') return fail(c, 403, 'not_owner');
      await db.prepare('DELETE FROM event_images WHERE event_id = ?').bind(a.event.id).run();
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  r.get(
    '/:id/image',
    auth(async (c, me) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      const row = await db.prepare('SELECT data FROM event_images WHERE event_id = ?').bind(a.event.id).first<{ data: string }>();
      if (!row) return fail(c, 404, 'image_not_found');
      const bytes = decodeBase64(row.data)!;
      return new Response(bytes, {
        status: 200,
        headers: {
          'Content-Type': 'image/jpeg',
          'Content-Length': String(bytes.length),
          'Cache-Control': `private, max-age=${EVENT_IMAGE_CACHE_SECONDS}`,
        },
      });
    }),
  );

  return r;
}
