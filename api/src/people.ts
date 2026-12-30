import { Hono } from 'hono';

import { AVATAR_V_COL, avatarUrl, parseFavoriteReasons, parseProfileStyle, currentUser, fail, originOf, type Ctx, type Env, type Privacy, type ProfileStyle, type UserRow } from './auth';
import { blockedBetween, hasBlock, notify } from './bildirim';
import { hasEntitlement, isPremiumTestUsername } from './premium';
import { pushLater } from './push';
import { hitWindow } from './throttle';
import { normalizeUsername, UUID_RE } from './validation';

/**
 * Kişiler: kullanıcı adıyla arama, takip istekleri, takipçiler ve bildirimler.
 * Kurallar: kişi yalnızca kullanıcı adıyla bulunur; birini eklemek bir istektir, karşı taraf
 * kabul edince takip başlar. Profil gizliliği uygulamadaki canSeeProfileDetails ile aynıdır.
 */

/** Bir kişiden saatte en çok bu kadar yeni takip isteği. */
export const FOLLOW_REQUESTS_PER_HOUR = 100;
/** Bir kişiden aynı kişiye 24 saatte en çok bu kadar yeni takip isteği (iste-geri çek-iste döngüsü). */
export const FOLLOW_REQUESTS_PER_TARGET_PER_DAY = 3;
/** Bir kişiden saatte en çok bu kadar arama (tam eşleşme gizli hesabı da bulur: tahmini sınırlar). */
export const SEARCHES_PER_HOUR = 300;
export const SEARCH_LIMIT = 20;
export const LIST_LIMIT = 500;
export const NOTIFICATION_LIMIT = 50;
/** Kullanıcı adları en çok 20 karakter (validation.ts USERNAME_RE); daha uzun arama boşuna. */
const SEARCH_MAX = 20;

export type FollowStatus = 'none' | 'requested' | 'following';

export type PersonSummary = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  username: string | null;
  privacy: Privacy;
  can_see_details: boolean;
  follow_status: FollowStatus;
  follows_me: boolean;
};

export type PersonView = PersonSummary & {
  bio: string | null;
  /** Şehir ve sevdiği etkinlikler: bio gibi yalnızca ayrıntıları görebilene; diğerlerine null. */
  city: string | null;
  favorite_reasons: string[] | null;
  /** Profil süsleri: kişi şu an Premium ve ayrıntıları görünüyorsa; değilse null. */
  profile_style: ProfileStyle | null;
  /** Burç anahtarı (ör. "leo"); doğum tarihinin kendisi gönderilmez. Tarih yoksa ya da gizliyse null. */
  zodiac: string | null;
  followers_count: number | null;
  following_count: number | null;
  /** Bu kişiyi engelledim (engeli kaldırabilmek için profil görünür kalır; ayrıntılar gizlidir). */
  blocked: boolean;
};

export type PersonRow = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_v: number | null;
  privacy: Privacy;
  i_follow: number;
  i_requested: number;
  follows_me: number;
};

/** Kişiye bakan: kimliği ve fotoğraf adreslerinin kurulacağı köken. */
export type Viewer = { id: string; origin: string };

/** Kişi sütunları; ?1 her zaman bakan kişinin kimliğidir. */
/** Burçların bitiş günleri (ay × 100 + gün, dahil); uygulamadaki src/lib/zodiac.ts ile aynı. */
const ZODIAC_ENDS: readonly [number, string][] = [
  [119, 'capricorn'], [218, 'aquarius'], [320, 'pisces'], [419, 'aries'], [520, 'taurus'], [620, 'gemini'],
  [722, 'cancer'], [822, 'leo'], [922, 'virgo'], [1022, 'libra'], [1121, 'scorpio'], [1221, 'sagittarius'], [1231, 'capricorn'],
];

export function zodiacOf(birthDate: string | null): string | null {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(birthDate ?? '');
  if (!m) return null;
  const day = Number(m[1]) * 100 + Number(m[2]);
  return ZODIAC_ENDS.find(([end]) => day <= end)?.[1] ?? null;
}

export const PERSON_COLS = `u.id, u.username, u.display_name, ${AVATAR_V_COL}, u.privacy,
  EXISTS (SELECT 1 FROM follows WHERE follower_id = ?1 AND followee_id = u.id) AS i_follow,
  EXISTS (SELECT 1 FROM follow_requests WHERE requester_id = ?1 AND target_id = u.id) AS i_requested,
  EXISTS (SELECT 1 FROM follows WHERE follower_id = u.id AND followee_id = ?1) AS follows_me`;

/** Ayrıntıları görebilir mi: kendisi, herkese açık ya da takipçilere açık ve kabul edilmiş takipçi. */
export function canSee(viewerId: string, row: Pick<PersonRow, 'id' | 'privacy' | 'i_follow'>): boolean {
  if (row.id === viewerId) return true;
  if (row.privacy === 'public') return true;
  return row.privacy === 'followers' && !!row.i_follow;
}

export function toSummary(viewer: Viewer, row: PersonRow, showUsername = false): PersonSummary {
  const see = canSee(viewer.id, row);
  return {
    id: row.id,
    full_name: row.display_name,
    avatar_url: avatarUrl(viewer.origin, row.id, row.avatar_v),
    username: see || showUsername ? row.username : null,
    privacy: row.privacy,
    can_see_details: see,
    follow_status: row.i_follow ? 'following' : row.i_requested ? 'requested' : 'none',
    follows_me: !!row.follows_me,
  };
}

/** LIKE içindeki % _ \ karakterleri düz harf olarak aranır (ESCAPE '\'). */
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (m) => `\\${m}`);
}

export const viewerOf = (c: Ctx, me: { id: string }): Viewer => ({ id: me.id, origin: originOf(c) });

export const validId = (id: string) => UUID_RE.test(id);
/** Yoldaki :id (kimlikler küçük harfle saklanır). */
export const paramId = (c: Ctx) => (c.req.param('id') ?? '').toLowerCase();

export type Handler = (c: Ctx, me: UserRow, t: number) => Promise<Response>;

/** Oturum zorunlu: yoksa 401 not_signed_in. */
export function authed(now: () => number) {
  return (h: Handler) => async (c: Ctx) => {
    const t = now();
    const cur = await currentUser(c, t);
    if (!cur) return fail(c, 401, 'not_signed_in');
    return h(c, cur.user, t);
  };
}

export async function people(db: D1Database, sql: string, ...params: unknown[]): Promise<PersonRow[]> {
  return (await db.prepare(sql).bind(...params).all<PersonRow>()).results;
}

/** /users: arama, profil ve takip isteği. */
export function userRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();
  const auth = authed(now);

  // Arama yalnızca kullanıcı adında: tam eşleşme (gizlilik ne olursa olsun) önce, sonra
  // bu harflerle başlayan herkese açık hesaplar. Ad, şehir vb. alanlarda arama yapılmaz.
  r.get(
    '/search',
    auth(async (c, me, t) => {
      let q = normalizeUsername(c.req.query('q') ?? '');
      if (q.startsWith('@')) q = q.slice(1);
      if (q.length < 2 || q.length > SEARCH_MAX) return c.json({ users: [] });
      const wait = await hitWindow(c.env.DB, `search:u:${me.id}`, t, SEARCHES_PER_HOUR, 60 * 60_000);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);
      const rows = await people(
        c.env.DB,
        `SELECT ${PERSON_COLS} FROM users u
         WHERE u.id <> ?1 AND (u.username = ?2 OR (u.privacy = 'public' AND u.username LIKE ?3 ESCAPE '\\'))
           AND NOT ${blockedBetween('?1', 'u.id')}
         ORDER BY (u.username = ?2) DESC, u.username
         LIMIT ?4`,
        me.id,
        q,
        `${escapeLike(q)}%`,
        SEARCH_LIMIT,
      );
      // Kullanıcı adını arayan zaten yazdı: aramada her zaman döner.
      return c.json({ users: rows.map((row) => toSummary(viewerOf(c, me), row, true)) });
    }),
  );

  r.get(
    '/:id',
    auth(async (c, me, t) => {
      const id = paramId(c);
      if (!validId(id)) return fail(c, 404, 'user_not_found');
      const row = await c.env.DB
        .prepare(
          `SELECT ${PERSON_COLS}, u.bio, u.city, u.favorite_reasons, u.profile_style, u.birth_date, ${hasEntitlement('u.id', '?3')} AS entitled,
             (SELECT COUNT(*) FROM follows WHERE followee_id = u.id) AS followers_count,
             (SELECT COUNT(*) FROM follows WHERE follower_id = u.id) AS following_count,
             EXISTS (SELECT 1 FROM blocks WHERE blocker_id = ?1 AND blocked_id = u.id) AS i_blocked,
             EXISTS (SELECT 1 FROM blocks WHERE blocker_id = u.id AND blocked_id = ?1) AS blocked_me
           FROM users u WHERE u.id = ?2`,
        )
        .bind(me.id, id, t)
        .first<PersonRow & { profile_style: string | null; birth_date: string | null; entitled: number; bio: string | null; city: string | null; favorite_reasons: string | null; followers_count: number; following_count: number; i_blocked: number; blocked_me: number }>();
      if (!row || (row.blocked_me && !row.i_blocked)) return fail(c, 404, 'user_not_found');
      const blocked = !!row.i_blocked;
      const summary = toSummary(viewerOf(c, me), row);
      if (blocked) summary.can_see_details = false;
      const see = summary.can_see_details;
      const user: PersonView = {
        ...summary,
        bio: see ? row.bio : null,
        city: see ? row.city : null,
        favorite_reasons: see ? parseFavoriteReasons(row.favorite_reasons) : null,
        profile_style: see && (row.entitled || isPremiumTestUsername(row.username)) ? parseProfileStyle(row.profile_style) : null,
        zodiac: see ? zodiacOf(row.birth_date) : null,
        followers_count: see ? row.followers_count : null,
        following_count: see ? row.following_count : null,
        blocked,
      };
      return c.json({ user });
    }),
  );

  // Takip isteği gönderir (tekrar gönderilirse yenisi açılmaz). Zaten takip ediliyorsa bir şey yapmaz.
  r.post(
    '/:id/follow',
    auth(async (c, me, t) => {
      const id = paramId(c);
      if (!validId(id)) return fail(c, 404, 'user_not_found');
      if (id === me.id) return fail(c, 400, 'cannot_follow_self');
      const db = c.env.DB;
      const rel = await db
        .prepare(
          `SELECT
             EXISTS (SELECT 1 FROM follows WHERE follower_id = ?1 AND followee_id = u.id) AS i_follow,
             EXISTS (SELECT 1 FROM follow_requests WHERE requester_id = ?1 AND target_id = u.id) AS i_requested,
             u.privacy
           FROM users u WHERE u.id = ?2`,
        )
        .bind(me.id, id)
        .first<{ i_follow: number; i_requested: number; privacy: Privacy }>();
      if (!rel || (await hasBlock(db, me.id, id))) return fail(c, 404, 'user_not_found');
      if (rel.i_follow) return c.json({ follow_status: 'following' as FollowStatus });
      if (rel.i_requested) return c.json({ follow_status: 'requested' as FollowStatus });

      const wait = await hitWindow(db, `follow:u:${me.id}`, t, FOLLOW_REQUESTS_PER_HOUR, 60 * 60_000);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);
      const pairWait = await hitWindow(db, `follow:pair:${me.id}:${id}`, t, FOLLOW_REQUESTS_PER_TARGET_PER_DAY, 24 * 60 * 60_000);
      if (pairWait > 0) return fail(c, 429, 'too_many_attempts', pairWait);
      // Herkese açık hesapta takip anında başlar, istek oluşmaz (Fambo, 19 Ara 2026). Gizli ve
      // yalnız takipçilere açık hesaplarda onay akışı sürer.
      if (rel.privacy === 'public') {
        await db.batch([
          db.prepare('INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (?, ?, ?)').bind(me.id, id, t),
          db.prepare('DELETE FROM follow_requests WHERE requester_id = ? AND target_id = ?').bind(me.id, id),
        ]);
        return c.json({ follow_status: 'following' as FollowStatus });
      }
      const res = await db
        .prepare('INSERT OR IGNORE INTO follow_requests (requester_id, target_id, created_at) VALUES (?, ?, ?)')
        .bind(me.id, id, t)
        .run();
      // Aynı anda iki istek: yalnızca gerçekten açılan istek bildirim üretir.
      if (res.meta.changes > 0) {
        await notify(db, id, 'follow_request', { from: me.id }, t);
        pushLater(c, id, 'follow_request', { from: me.id });
      }
      return c.json({ follow_status: 'requested' as FollowStatus });
    }),
  );

  // Bekleyen isteği geri çeker ve/veya takibi bırakır.
  r.delete(
    '/:id/follow',
    auth(async (c, me) => {
      const id = paramId(c);
      if (!validId(id)) return fail(c, 404, 'user_not_found');
      if (id === me.id) return fail(c, 400, 'cannot_follow_self');
      const db = c.env.DB;
      const req = await db.prepare('DELETE FROM follow_requests WHERE requester_id = ? AND target_id = ?').bind(me.id, id).run();
      if (req.meta.changes > 0) {
        // Karşı tarafın henüz okumadığı istek bildirimi de kalkar.
        await db
          .prepare("DELETE FROM notifications WHERE user_id = ? AND type = 'follow_request' AND read_at IS NULL AND payload = ?")
          .bind(id, JSON.stringify({ from: me.id }))
          .run();
      }
      await db.prepare('DELETE FROM follows WHERE follower_id = ? AND followee_id = ?').bind(me.id, id).run();
      return c.json({ follow_status: 'none' as FollowStatus });
    }),
  );

  return r;
}

type NotificationRow = { id: string; type: string; payload: string | null; read_at: number | null; created_at: number };

/** Etkinlik bildirim türleri (events.ts üretir). */
export const EVENT_NOTIFICATION_TYPES = ['event_invite', 'event_rsvp', 'event_cancelled', 'event_closed', 'event_comment', 'event_reaction', 'event_updated', 'event_dispute', 'event_dispute_result', 'event_ring', 'event_capsule'] as const;

/** Etkinliğe tepki bildiriminin fiili (tür başına). */
export const REACTION_NOTIFICATION_VERBS: Record<string, string> = {
  heart: 'kalp bıraktı ❤️',
  like: 'beğendi 👍',
  eyes: 'göz attı 👀',
};

/** "<Ad> kalp bıraktı ❤️" gibi bildirim metni; ad ya da tür bilinmiyorsa null. */
export function reactionNotificationText(name: string | null | undefined, kind: unknown): string | null {
  const n = name?.trim();
  const verb = typeof kind === 'string' ? REACTION_NOTIFICATION_VERBS[kind] : undefined;
  return n && verb ? `${n} ${verb}` : null;
}

function payloadOf(n: NotificationRow): Record<string, unknown> {
  if (!n.payload) return {};
  try {
    const p: unknown = JSON.parse(n.payload);
    return p && typeof p === 'object' && !Array.isArray(p) ? (p as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const strOrNull = (v: unknown) => (typeof v === 'string' ? v : null);

/** Bildirimdeki kişi: istek için "from", diğer bilinen türlerde "by". Bilinmeyen tür → kişi yok. */
function notificationPerson(n: NotificationRow): string | null {
  const p = payloadOf(n);
  if (n.type === 'follow_request') return strOrNull(p.from);
  if (n.type === 'follow_accepted' || (EVENT_NOTIFICATION_TYPES as readonly string[]).includes(n.type)) return strOrNull(p.by);
  return null;
}

/** Bildirimdeki etkinlik kimliği (iptal bildiriminde etkinlik silinmiştir: kimlik yok). */
function notificationEventId(n: NotificationRow): string | null {
  if (n.type === 'event_cancelled' || !(EVENT_NOTIFICATION_TYPES as readonly string[]).includes(n.type)) return null;
  return strOrNull(payloadOf(n).event);
}

/** /me: gelen istekler, takipçiler, takip edilenler ve bildirimler. */
export function meRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();
  const auth = authed(now);

  r.get(
    '/follow-requests',
    auth(async (c, me) => {
      const rows = await people(
        c.env.DB,
        `SELECT ${PERSON_COLS}, fr.created_at AS requested_at
         FROM follow_requests fr JOIN users u ON u.id = fr.requester_id
         WHERE fr.target_id = ?1
         ORDER BY fr.created_at DESC, u.username
         LIMIT ?2`,
        me.id,
        LIST_LIMIT,
      );
      const requests = (rows as Array<PersonRow & { requested_at: number }>).map((row) => ({
        ...toSummary(viewerOf(c, me), row),
        requested_at: row.requested_at,
      }));
      return c.json({ requests });
    }),
  );

  r.post(
    '/follow-requests/:id/accept',
    auth(async (c, me, t) => {
      const id = paramId(c);
      if (!validId(id)) return fail(c, 404, 'request_not_found');
      const db = c.env.DB;
      // Takip ve isteğin silinmesi tek işlemde (yarıda kalırsa istek kaybolmaz). Takip yalnızca istek
      // varsa yazılır; iki kez kabul edilse bile isteği yalnızca biri siler: tek bildirim olur.
      const [, req] = await db.batch([
        db
          .prepare(
            `INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at)
             SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM follow_requests WHERE requester_id = ?1 AND target_id = ?2)`,
          )
          .bind(id, me.id, t),
        db.prepare('DELETE FROM follow_requests WHERE requester_id = ? AND target_id = ?').bind(id, me.id),
      ]);
      if (req.meta.changes === 0) return fail(c, 404, 'request_not_found');
      await notify(db, id, 'follow_accepted', { by: me.id }, t);
      pushLater(c, id, 'follow_accepted', { by: me.id });
      return c.json({ ok: true });
    }),
  );

  // Reddedilen istek sessizce silinir; isteyene bildirim gitmez.
  r.post(
    '/follow-requests/:id/reject',
    auth(async (c, me) => {
      const id = paramId(c);
      if (!validId(id)) return fail(c, 404, 'request_not_found');
      const req = await c.env.DB.prepare('DELETE FROM follow_requests WHERE requester_id = ? AND target_id = ?').bind(id, me.id).run();
      if (req.meta.changes === 0) return fail(c, 404, 'request_not_found');
      return c.json({ ok: true });
    }),
  );

  r.delete(
    '/followers/:id',
    auth(async (c, me) => {
      const id = paramId(c);
      if (!validId(id)) return fail(c, 404, 'user_not_found');
      await c.env.DB.prepare('DELETE FROM follows WHERE follower_id = ? AND followee_id = ?').bind(id, me.id).run();
      return c.json({ ok: true });
    }),
  );

  r.get(
    '/following',
    auth(async (c, me) => {
      const rows = await people(
        c.env.DB,
        `SELECT ${PERSON_COLS} FROM follows f JOIN users u ON u.id = f.followee_id
         WHERE f.follower_id = ?1 ORDER BY f.created_at DESC, u.username LIMIT ?2`,
        me.id,
        LIST_LIMIT,
      );
      return c.json({ users: rows.map((row) => toSummary(viewerOf(c, me), row)) });
    }),
  );

  r.get(
    '/followers',
    auth(async (c, me) => {
      const rows = await people(
        c.env.DB,
        `SELECT ${PERSON_COLS} FROM follows f JOIN users u ON u.id = f.follower_id
         WHERE f.followee_id = ?1 ORDER BY f.created_at DESC, u.username LIMIT ?2`,
        me.id,
        LIST_LIMIT,
      );
      return c.json({ users: rows.map((row) => toSummary(viewerOf(c, me), row)) });
    }),
  );

  r.get(
    '/notifications',
    auth(async (c, me) => {
      const db = c.env.DB;
      const list = (
        await db
          .prepare(
            `SELECT id, type, payload, read_at, created_at FROM notifications
             WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?`,
          )
          .bind(me.id, NOTIFICATION_LIMIT)
          .all<NotificationRow>()
      ).results;
      const ids = [...new Set(list.map(notificationPerson).filter((v): v is string => !!v))];
      const byId = new Map<string, PersonSummary>();
      if (ids.length) {
        const rows = await people(
          db,
          `SELECT ${PERSON_COLS} FROM users u WHERE u.id IN (SELECT value FROM json_each(?2))`,
          me.id,
          JSON.stringify(ids),
        );
        for (const row of rows) byId.set(row.id, toSummary(viewerOf(c, me), row));
      }
      const eventIds = [...new Set(list.map(notificationEventId).filter((v): v is string => !!v))];
      const titles = new Map<string, string>();
      if (eventIds.length) {
        const rows = (
          await db
            .prepare('SELECT id, title FROM events WHERE id IN (SELECT value FROM json_each(?))')
            .bind(JSON.stringify(eventIds))
            .all<{ id: string; title: string }>()
        ).results;
        for (const row of rows) titles.set(row.id, row.title);
      }
      const unread = await db
        .prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL')
        .bind(me.id)
        .first<{ n: number }>();
      const notifications = list.map((n) => {
        const pid = notificationPerson(n);
        const eid = notificationEventId(n);
        const p = payloadOf(n);
        let event: { id: string | null; title: string } | null = null;
        if (eid && titles.has(eid)) event = { id: eid, title: titles.get(eid)! };
        else if (n.type === 'event_cancelled' && typeof p.title === 'string') event = { id: null, title: p.title };
        const rsvp = n.type === 'event_rsvp' && (p.rsvp === 'going' || p.rsvp === 'notGoing') ? p.rsvp : null;
        const user = (pid && byId.get(pid)) || null;
        const reaction = n.type === 'event_reaction' && typeof p.kind === 'string' && p.kind in REACTION_NOTIFICATION_VERBS ? p.kind : null;
        return {
          id: n.id,
          type: n.type,
          created_at: n.created_at,
          read: n.read_at !== null,
          user,
          event,
          rsvp,
          ...(n.type === 'event_reaction' ? { reaction, text: reactionNotificationText(user?.full_name, reaction) } : {}),
          ...(n.type === 'event_dispute_result' ? { accepted: p.accepted === true } : {}),
        };
      });
      return c.json({ notifications, unread: unread?.n ?? 0 });
    }),
  );

  r.post(
    '/notifications/read',
    auth(async (c, me, t) => {
      await c.env.DB.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').bind(t, me.id).run();
      return c.json({ ok: true });
    }),
  );

  // Tek bildirimi okundu işaretler (zaten okunduysa bir şey değişmez).
  r.post(
    '/notifications/:id/read',
    auth(async (c, me, t) => {
      const id = paramId(c);
      if (!validId(id)) return fail(c, 404, 'notification_not_found');
      const db = c.env.DB;
      const row = await db.prepare('SELECT read_at FROM notifications WHERE id = ? AND user_id = ?').bind(id, me.id).first<{ read_at: number | null }>();
      if (!row) return fail(c, 404, 'notification_not_found');
      if (row.read_at === null) await db.prepare('UPDATE notifications SET read_at = ? WHERE id = ?').bind(t, id).run();
      return c.json({ ok: true });
    }),
  );

  return r;
}
