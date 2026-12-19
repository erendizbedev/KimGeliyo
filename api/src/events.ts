import { Hono } from 'hono';

import { body, fail, str, type Ctx, type Env } from './auth';
import { hashPassword, iterationsFrom, verifyPassword } from './password';
import { authed, notify, PERSON_COLS, people, toSummary, validId, viewerOf, type PersonRow, type PersonSummary, type Viewer } from './people';
import { EVENT_REASONS, findReason, FREE_MONTHLY_EVENT_LIMIT, isCardForReason, nextPeriodStart, periodOf, premiumStatus, reserveQuota } from './premium';
import { bytesToBase64, decodeBase64 } from './account';
import { dailyInviteLimit, dayOf, isNewAccount, nextDayStart, openEventCount, PREMIUM_OPEN_EVENT_CAP, releaseInvites, reserveInvites, typeMonthCount, typeMonthLimit } from './limits';
import { pushLater } from './push';
import { statsFor } from './stats';
import { clearAttempts, hitWindow, recordFailure, remainingLock } from './throttle';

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
/** Davetli başına serbest hatalı parola denemesi; sonra bekleme ikiye katlanır (throttle.ts). */
export const PAROLA_FREE_FAILS = 5;
export const EVENT_LIST_LIMIT = 500;
/** Kapak görseli: en çok 300 KB JPEG ya da PNG (base64, isteğe bağlı data: önekiyle). */
export const COVER_MAX_BYTES = 300 * 1024;
/** Saatlik sınırlar (kişi başına). */
export const EVENTS_PER_HOUR = 30;
export const COMMENTS_PER_HOUR = 60;
/** Geçmiş saat denetiminde tanınan pay (uygulamadaki validateEvent ile aynı: 1 dk). */
const PAST_GRACE_MS = 60_000;

/** Tepki türleri (uygulamadaki sırayla): kalp ❤️, beğeni 👍, bakıyorum 👀. */
export const REACTION_KINDS = ['heart', 'like', 'eyes'] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];
const isReactionKind = (v: unknown): v is ReactionKind => typeof v === 'string' && (REACTION_KINDS as readonly string[]).includes(v);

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
  has_cover: number;
};

const EVENT_COLS = `e.id, e.owner_id, e.reason, e.title, e.starts_at, e.location_name, e.location_address, e.details, e.notes,
  e.created_at, e.closed_at, e.invite_card_id, e.helper_organizer_id, e.invite_code, e.parola_hash,
  EXISTS (SELECT 1 FROM event_covers WHERE event_id = e.id) AS has_cover`;

type InviteeRow = PersonRow & { event_id: string; rsvp: Rsvp; excuse: string | null; attended: number | null; responded_at: number | null; parola_at: number | null };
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
};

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
  invite_code: string | null;
  /** Etkinliğin parolası var mı (parolanın kendisi ya da karması asla dönmez). */
  has_parola: boolean;
  /** Bakan davetli parolayı girdi mi (sahip için hep false). */
  my_parola_ok: boolean;
  /** Kapak görseli var mı (listede yalnızca bu döner). */
  has_cover: boolean;
  /** Tek etkinlik yanıtlarında: "data:image/jpeg|png;base64,…" ya da null. Listede yoktur. */
  cover_image?: string | null;
  invitees: EventInvitee[];
  counts: { going: number; not_going: number; pending: number };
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

/** Etkinlikleri arayüzün ihtiyaç duyduğu tam biçimde kurar (kişiler, davetliler, yorumlar, tepkiler). */
async function buildEvents(db: D1Database, viewer: Viewer, rows: EventRow[], t: number, withCover = false): Promise<EventJson[]> {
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
    `SELECT ${PERSON_COLS}, i.event_id, i.rsvp, i.excuse, i.attended, i.responded_at, i.parola_at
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
     ORDER BY c.created_at, c.rowid`,
    viewer.id,
    ids,
  )) as CommentRow[];
  const reactions = (
    await db
      .prepare(
        `SELECT event_id, comment_id, kind, COUNT(*) AS n, MAX(user_id = ?1) AS mine FROM reactions
         WHERE event_id IN (SELECT value FROM json_each(?2)) GROUP BY event_id, comment_id, kind`,
      )
      .bind(viewer.id, ids)
      .all<ReactionRow>()
  ).results;

  const covers = new Map<string, string>();
  if (withCover && rows.some((e) => e.has_cover)) {
    const list = (
      await db
        .prepare('SELECT event_id, mime, data FROM event_covers WHERE event_id IN (SELECT value FROM json_each(?))')
        .bind(ids)
        .all<{ event_id: string; mime: string; data: string }>()
    ).results;
    for (const x of list) covers.set(x.event_id, `data:${x.mime};base64,${x.data}`);
  }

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
    const participant = isParticipant(e.owner_id, viewer.id, mine);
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
      invite_code: e.invite_code,
      has_parola: e.parola_hash !== null,
      my_parola_ok: !isOwner && (mine?.parola_at ?? null) !== null,
      has_cover: !!e.has_cover,
      ...(withCover ? { cover_image: covers.get(e.id) ?? null } : {}),
      invitees: list.map((i) => ({
        ...toSummary(viewer, i),
        rsvp: i.rsvp,
        // Mazeret yalnızca sahibe ve yazan kişiye görünür.
        excuse: isOwner || i.id === viewer.id ? i.excuse : null,
        attended: toBool(i.attended),
        responded_at: i.responded_at,
        parola_ok: isOwner || i.id === viewer.id ? i.parola_at !== null : null,
      })),
      counts,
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
        can_rsvp: !isOwner && !closed,
        can_mark_attendance: isOwner && !closed && started,
        can_close: isOwner && !closed && started,
        can_delete: isOwner,
        can_comment: closed && participant,
        can_support: canSupport(e.owner_id, viewer.id, mine),
        can_react_to_comments: closed && participant,
      },
    };
  });
}

type Access = {
  event: EventRow;
  role: 'owner' | 'invitee';
  invite: { rsvp: Rsvp; attended: number | null; excuse: string | null; parola_at: number | null } | null;
};

/** Etkinlik ve bakan kişinin rolü. Sahibi ya da davetlisi değilse null (dışarıya 404). */
async function access(db: D1Database, eventId: string, userId: string): Promise<Access | null> {
  if (!validId(eventId)) return null;
  const row = await db
    .prepare(
      `SELECT ${EVENT_COLS}, i.user_id AS inv_user, i.rsvp AS inv_rsvp, i.attended AS inv_attended, i.excuse AS inv_excuse, i.parola_at AS inv_parola_at
       FROM events e LEFT JOIN event_invitees i ON i.event_id = e.id AND i.user_id = ?2
       WHERE e.id = ?1`,
    )
    .bind(eventId, userId)
    .first<EventRow & { inv_user: string | null; inv_rsvp: Rsvp | null; inv_attended: number | null; inv_excuse: string | null; inv_parola_at: number | null }>();
  if (!row) return null;
  const { inv_user, inv_rsvp, inv_attended, inv_excuse, inv_parola_at, ...event } = row;
  if (event.owner_id === userId) return { event, role: 'owner', invite: null };
  if (!inv_user) return null;
  return { event, role: 'invitee', invite: { rsvp: inv_rsvp ?? 'pending', attended: inv_attended, excuse: inv_excuse, parola_at: inv_parola_at } };
}

async function loadOne(db: D1Database, viewer: Viewer, id: string, t: number): Promise<EventJson> {
  const row = await db.prepare(`SELECT ${EVENT_COLS} FROM events e WHERE e.id = ?`).bind(id).first<EventRow>();
  return (await buildEvents(db, viewer, [row!], t, true))[0];
}

type Cover = { mime: 'image/jpeg' | 'image/png'; data: string };

/** İsteğe bağlı kapak: null/""/yok → null; geçersizse 'invalid'. */
function parseCover(v: unknown): Cover | null | 'invalid' {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string') return 'invalid';
  if (v.length > Math.ceil((COVER_MAX_BYTES * 4) / 3) + 64) return 'invalid';
  const m = /^data:image\/(jpe?g|png);base64,/i.exec(v);
  const bytes = decodeBase64(m ? v.slice(m[0].length) : v);
  if (!bytes || bytes.length > COVER_MAX_BYTES) return 'invalid';
  const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (!jpeg && !png) return 'invalid';
  return { mime: jpeg ? 'image/jpeg' : 'image/png', data: bytesToBase64(bytes) };
}

/** "starts_at": unix ms (sayı) ya da saat dilimli ISO 8601 metni. */
function parseTime(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.trunc(v);
  if (typeof v === 'string' && v.trim()) return Date.parse(v);
  return NaN;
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
      return c.json({ event: (await buildEvents(c.env.DB, viewerOf(c, me), [a.event], t, true))[0] });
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
      const startsAt = parseTime(b.starts_at);
      if (Number.isNaN(startsAt)) return fail(c, 400, 'invalid_starts_at');
      if (startsAt < t - PAST_GRACE_MS) return fail(c, 400, 'starts_at_in_past');
      const rawInvitees = Array.isArray(b.invitee_ids) ? b.invitee_ids : [];
      if (!rawInvitees.length) return fail(c, 400, 'missing_invitees');
      const title = str(b.title).trim();
      if (title.length > MAX_TITLE) return fail(c, 400, 'title_too_long');
      const details = str(b.details).trim();
      if (details.length > MAX_DETAILS) return fail(c, 400, 'details_too_long');
      const notes = str(b.notes).trim();
      if (notes.length > MAX_NOTES) return fail(c, 400, 'notes_too_long');
      let location: { name: string; address: string } | null = null;
      if (b.location && typeof b.location === 'object' && !Array.isArray(b.location)) {
        const l = b.location as Record<string, unknown>;
        const name = str(l.name).trim();
        const address = str(l.address).trim();
        if (name.length > MAX_LOCATION || address.length > MAX_LOCATION) return fail(c, 400, 'location_too_long');
        if (name || address) location = { name, address };
      }
      // İsteğe bağlı etkinlik parolası (null, "" ya da yok → parolasız).
      const parolaRaw = b.parola;
      let parola: string | null = null;
      if (parolaRaw !== undefined && parolaRaw !== null && parolaRaw !== '') {
        if (typeof parolaRaw !== 'string') return fail(c, 400, 'invalid_parola');
        parola = parolaRaw.trim();
        if (parola.length < MIN_PAROLA) return fail(c, 400, 'parola_too_short');
        if (parola.length > MAX_PAROLA) return fail(c, 400, 'parola_too_long');
      }
      const cover = parseCover(b.cover_image);
      if (cover === 'invalid') return fail(c, 400, 'invalid_cover_image');

      // Davetliler: geçerli kimlik, kendisi değil ve sahibin takip ettiği kişi.
      if (!rawInvitees.every((v) => typeof v === 'string' && validId(v))) return fail(c, 400, 'invalid_invitees');
      const inviteeIds = [...new Set((rawInvitees as string[]).map((v) => v.toLowerCase()))];
      if (inviteeIds.length > MAX_INVITEES) return fail(c, 400, 'too_many_invitees');
      if (inviteeIds.includes(me.id)) return fail(c, 400, 'invalid_invitees');
      const followed = await db
        .prepare('SELECT COUNT(*) AS n FROM follows WHERE follower_id = ? AND followee_id IN (SELECT value FROM json_each(?))')
        .bind(me.id, JSON.stringify(inviteeIds))
        .first<{ n: number }>();
      if ((followed?.n ?? 0) !== inviteeIds.length) return fail(c, 400, 'invalid_invitees');

      // Premium: kilitli sebep ve davet kartı.
      const cardRaw = b.invite_card_id;
      const cardId = cardRaw === undefined || cardRaw === null || cardRaw === '' ? null : str(cardRaw);
      if (cardRaw !== undefined && cardRaw !== null && cardRaw !== '' && typeof cardRaw !== 'string') return fail(c, 400, 'invalid_invite_card');
      const status = await premiumStatus(db, me, t);
      if (!status.premium && (reason.premium || cardId !== null)) return fail(c, 403, 'premium_required');
      if (cardId !== null && !isCardForReason(cardId, reason.key)) return fail(c, 400, 'invalid_invite_card');

      const wait = await hitWindow(db, `event:create:u:${me.id}`, t, EVENTS_PER_HOUR, 60 * 60_000);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);

      // Etkinlik sınırları (limits.ts, 9.18): aynı sebep/ay, Premium açık tavanı, günlük davet.
      const acct = await db.prepare('SELECT created_at FROM users WHERE id = ?').bind(me.id).first<{ created_at: number }>();
      const fresh = isNewAccount(acct?.created_at ?? t, t);
      const typeLimit = typeMonthLimit(fresh);
      if ((await typeMonthCount(db, me.id, reason.key, startsAt, t)) >= typeLimit) {
        return c.json({ error: 'type_month_limit_reached', limit: typeLimit, reason: reason.key, month: periodOf(startsAt) }, 403);
      }
      if (status.premium && (await openEventCount(db, me.id, t)) >= PREMIUM_OPEN_EVENT_CAP) {
        return c.json({ error: 'open_event_cap_reached', limit: PREMIUM_OPEN_EVENT_CAP }, 403);
      }
      const inviteLimit = dailyInviteLimit(fresh, fresh ? 0 : (await statsFor(db, me.id)).stats.score);
      const day = dayOf(t);
      if (!(await reserveInvites(db, me.id, day, inviteeIds.length, inviteLimit))) {
        return c.json({ error: 'daily_invite_limit_reached', limit: inviteLimit, resets_at: nextDayStart(t) }, 429);
      }

      // Aylık hak (Türkiye saatine göre takvim ayı). Oluşturma sayılır; silmek geri vermez.
      const period = periodOf(t);
      if (!(await reserveQuota(db, me.id, period, status.premium ? null : FREE_MONTHLY_EVENT_LIMIT))) {
        await releaseInvites(db, me.id, day, inviteeIds.length);
        return c.json({ error: 'monthly_limit_reached', resets_at: nextPeriodStart(t) }, 403);
      }

      const id = crypto.randomUUID();
      const parolaHash = parola === null ? null : await hashPassword(parola, iterationsFrom(c.env.PBKDF2_ITERATIONS));
      const stmts = [
        db
          .prepare(
            `INSERT INTO events (id, owner_id, reason, title, starts_at, location_name, location_address, details, notes, created_at, closed_at, invite_card_id, helper_organizer_id, invite_code, parola_hash)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, NULL, ?)`,
          )
          .bind(id, me.id, reason.key, title || reason.label, startsAt, location?.name ?? null, location?.address ?? null, details, notes, t, cardId, parolaHash),
      ];
      if (cover) {
        stmts.push(db.prepare('INSERT INTO event_covers (event_id, mime, data, updated_at) VALUES (?, ?, ?, ?)').bind(id, cover.mime, cover.data, t));
      }
      for (const uid of inviteeIds) {
        stmts.push(
          db
            .prepare("INSERT INTO event_invitees (event_id, user_id, rsvp, excuse, attended, responded_at, created_at) VALUES (?, ?, 'pending', NULL, NULL, NULL, ?)")
            .bind(id, uid, t),
        );
        stmts.push(
          db
            .prepare("INSERT INTO notifications (id, user_id, type, payload, read_at, created_at) VALUES (?, ?, 'event_invite', ?, NULL, ?)")
            .bind(crypto.randomUUID(), uid, JSON.stringify({ event: id, by: me.id }), t),
        );
      }
      try {
        await db.batch(stmts);
      } catch (e) {
        // Etkinlik yazılamadıysa ayrılan haklar geri verilir.
        await db.prepare('UPDATE event_quota SET used = used - 1 WHERE user_id = ? AND period = ? AND used > 0').bind(me.id, period).run();
        await releaseInvites(db, me.id, day, inviteeIds.length);
        throw e;
      }
      return c.json({ event: await loadOne(db, viewerOf(c, me), id, t) }, 201);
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
      const stmts: D1PreparedStatement[] = [];
      if (a.event.closed_at === null) {
        const invitees = (await db.prepare('SELECT user_id FROM event_invitees WHERE event_id = ?').bind(a.event.id).all<{ user_id: string }>()).results;
        for (const i of invitees) {
          stmts.push(
            db
              .prepare("INSERT INTO notifications (id, user_id, type, payload, read_at, created_at) VALUES (?, ?, 'event_cancelled', ?, NULL, ?)")
              .bind(crypto.randomUUID(), i.user_id, JSON.stringify({ title: a.event.title, by: me.id }), t),
          );
        }
      }
      // Açıkken silinen etkinlik aynı sebep/ay sayacında kalır (limits.ts typeMonthCount).
      if (a.event.closed_at === null && a.event.starts_at > t) {
        stmts.push(
          db
            .prepare('INSERT OR IGNORE INTO event_deletions (event_id, user_id, reason, month, deleted_at) VALUES (?, ?, ?, ?, ?)')
            .bind(a.event.id, me.id, a.event.reason, periodOf(a.event.starts_at), t),
        );
      }
      stmts.push(db.prepare('DELETE FROM events WHERE id = ?').bind(a.event.id));
      await db.batch(stmts);
      return c.json({ ok: true });
    }),
  );

  // Davetli kendi yanıtını verir. Kapanınca değişmez.
  r.post(
    '/:id/rsvp',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const a = await access(db, eventId(c), me.id);
      if (!a) return fail(c, 404, 'event_not_found');
      if (a.role !== 'invitee' || !a.invite) return fail(c, 403, 'not_invited');
      if (a.event.closed_at !== null) return fail(c, 409, 'event_closed');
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
      if (a.invite.rsvp !== rsvp) await notify(db, a.event.owner_id, 'event_rsvp', { event: a.event.id, by: me.id, rsvp }, t);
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
      }
      return c.json({ event: await loadOne(db, viewerOf(c, me), a.event.id, t) });
    }),
  );

  // Yoklamayı bitirir: "katılıyorum" deyip işaretlenmeyenler geldi sayılır. Kapanınca yanıt/yoklama donar.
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
        db.prepare("UPDATE event_invitees SET attended = 1 WHERE event_id = ? AND rsvp = 'going' AND attended IS NULL").bind(a.event.id),
      ]);
      if (res.meta.changes === 0) return fail(c, 409, 'event_closed');
      const came = (
        await db
          .prepare("SELECT user_id FROM event_invitees WHERE event_id = ? AND rsvp = 'going' AND attended = 1")
          .bind(a.event.id)
          .all<{ user_id: string }>()
      ).results;
      for (const p of came) await notify(db, p.user_id, 'event_closed', { event: a.event.id, by: me.id }, t);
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
      for (const uid of others) await notify(db, uid, 'event_comment', { event: a.event.id, by: me.id }, t);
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

  return r;
}
