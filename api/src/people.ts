import { Hono } from 'hono';

import { currentUser, fail, type Ctx, type Env, type Privacy, type UserRow } from './auth';
import { hitWindow } from './throttle';
import { normalizeUsername, UUID_RE } from './validation';

/**
 * Kişiler: kullanıcı adıyla arama, takip istekleri, takipçiler ve bildirimler.
 * Kurallar: kişi yalnızca kullanıcı adıyla bulunur; birini eklemek bir istektir, karşı taraf
 * kabul edince takip başlar. Profil gizliliği uygulamadaki canSeeProfileDetails ile aynıdır.
 */

/** Bir kişiden saatte en çok bu kadar yeni takip isteği. */
export const FOLLOW_REQUESTS_PER_HOUR = 100;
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
  followers_count: number | null;
  following_count: number | null;
};

type PersonRow = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  privacy: Privacy;
  i_follow: number;
  i_requested: number;
  follows_me: number;
};

/** Kişi sütunları; ?1 her zaman bakan kişinin kimliğidir. */
const PERSON_COLS = `u.id, u.username, u.display_name, u.avatar_url, u.privacy,
  EXISTS (SELECT 1 FROM follows WHERE follower_id = ?1 AND followee_id = u.id) AS i_follow,
  EXISTS (SELECT 1 FROM follow_requests WHERE requester_id = ?1 AND target_id = u.id) AS i_requested,
  EXISTS (SELECT 1 FROM follows WHERE follower_id = u.id AND followee_id = ?1) AS follows_me`;

/** Ayrıntıları görebilir mi: kendisi, herkese açık ya da takipçilere açık ve kabul edilmiş takipçi. */
function canSee(viewerId: string, row: PersonRow): boolean {
  if (row.id === viewerId) return true;
  if (row.privacy === 'public') return true;
  return row.privacy === 'followers' && !!row.i_follow;
}

function toSummary(viewerId: string, row: PersonRow, showUsername = false): PersonSummary {
  const see = canSee(viewerId, row);
  return {
    id: row.id,
    full_name: row.display_name,
    avatar_url: row.avatar_url,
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

const validId = (id: string) => UUID_RE.test(id);
/** Yoldaki :id (kimlikler küçük harfle saklanır). */
const paramId = (c: Ctx) => (c.req.param('id') ?? '').toLowerCase();

type Handler = (c: Ctx, me: UserRow, t: number) => Promise<Response>;

/** Oturum zorunlu: yoksa 401 not_signed_in. */
function authed(now: () => number) {
  return (h: Handler) => async (c: Ctx) => {
    const t = now();
    const cur = await currentUser(c, t);
    if (!cur) return fail(c, 401, 'not_signed_in');
    return h(c, cur.user, t);
  };
}

async function people(db: D1Database, sql: string, ...params: unknown[]): Promise<PersonRow[]> {
  return (await db.prepare(sql).bind(...params).all<PersonRow>()).results;
}

async function notify(db: D1Database, userId: string, type: string, payload: Record<string, string>, t: number) {
  await db
    .prepare('INSERT INTO notifications (id, user_id, type, payload, read_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)')
    .bind(crypto.randomUUID(), userId, type, JSON.stringify(payload), t)
    .run();
}

/** /users: arama, profil ve takip isteği. */
export function userRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();
  const auth = authed(now);

  // Arama yalnızca kullanıcı adında: tam eşleşme (gizlilik ne olursa olsun) önce, sonra
  // bu harflerle başlayan herkese açık hesaplar. Ad, şehir vb. alanlarda arama yapılmaz.
  r.get(
    '/search',
    auth(async (c, me) => {
      let q = normalizeUsername(c.req.query('q') ?? '');
      if (q.startsWith('@')) q = q.slice(1);
      if (q.length < 2 || q.length > SEARCH_MAX) return c.json({ users: [] });
      const rows = await people(
        c.env.DB,
        `SELECT ${PERSON_COLS} FROM users u
         WHERE u.id <> ?1 AND (u.username = ?2 OR (u.privacy = 'public' AND u.username LIKE ?3 ESCAPE '\\'))
         ORDER BY (u.username = ?2) DESC, u.username
         LIMIT ?4`,
        me.id,
        q,
        `${escapeLike(q)}%`,
        SEARCH_LIMIT,
      );
      // Kullanıcı adını arayan zaten yazdı: aramada her zaman döner.
      return c.json({ users: rows.map((row) => toSummary(me.id, row, true)) });
    }),
  );

  r.get(
    '/:id',
    auth(async (c, me) => {
      const id = paramId(c);
      if (!validId(id)) return fail(c, 404, 'user_not_found');
      const row = await c.env.DB
        .prepare(
          `SELECT ${PERSON_COLS}, u.bio,
             (SELECT COUNT(*) FROM follows WHERE followee_id = u.id) AS followers_count,
             (SELECT COUNT(*) FROM follows WHERE follower_id = u.id) AS following_count
           FROM users u WHERE u.id = ?2`,
        )
        .bind(me.id, id)
        .first<PersonRow & { bio: string | null; followers_count: number; following_count: number }>();
      if (!row) return fail(c, 404, 'user_not_found');
      const summary = toSummary(me.id, row);
      const see = summary.can_see_details;
      const user: PersonView = {
        ...summary,
        bio: see ? row.bio : null,
        followers_count: see ? row.followers_count : null,
        following_count: see ? row.following_count : null,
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
             EXISTS (SELECT 1 FROM follow_requests WHERE requester_id = ?1 AND target_id = u.id) AS i_requested
           FROM users u WHERE u.id = ?2`,
        )
        .bind(me.id, id)
        .first<{ i_follow: number; i_requested: number }>();
      if (!rel) return fail(c, 404, 'user_not_found');
      if (rel.i_follow) return c.json({ follow_status: 'following' as FollowStatus });
      if (rel.i_requested) return c.json({ follow_status: 'requested' as FollowStatus });

      const wait = await hitWindow(db, `follow:u:${me.id}`, t, FOLLOW_REQUESTS_PER_HOUR, 60 * 60_000);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);
      const res = await db
        .prepare('INSERT OR IGNORE INTO follow_requests (requester_id, target_id, created_at) VALUES (?, ?, ?)')
        .bind(me.id, id, t)
        .run();
      // Aynı anda iki istek: yalnızca gerçekten açılan istek bildirim üretir.
      if (res.meta.changes > 0) await notify(db, id, 'follow_request', { from: me.id }, t);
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

/** Bildirimdeki kişi: istek için "from", kabul için "by". Bilinmeyen tür → kişi yok. */
function notificationPerson(n: NotificationRow): string | null {
  const key = n.type === 'follow_request' ? 'from' : n.type === 'follow_accepted' ? 'by' : null;
  if (!key || !n.payload) return null;
  try {
    const p: unknown = JSON.parse(n.payload);
    const v = p && typeof p === 'object' ? (p as Record<string, unknown>)[key] : null;
    return typeof v === 'string' ? v : null;
  } catch {
    return null;
  }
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
        ...toSummary(me.id, row),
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
      // Önce istek silinir: iki kez kabul edilse bile tek takip ve tek bildirim olur.
      const req = await db.prepare('DELETE FROM follow_requests WHERE requester_id = ? AND target_id = ?').bind(id, me.id).run();
      if (req.meta.changes === 0) return fail(c, 404, 'request_not_found');
      await db
        .prepare('INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at) VALUES (?, ?, ?)')
        .bind(id, me.id, t)
        .run();
      await notify(db, id, 'follow_accepted', { by: me.id }, t);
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
      return c.json({ users: rows.map((row) => toSummary(me.id, row)) });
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
      return c.json({ users: rows.map((row) => toSummary(me.id, row)) });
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
        for (const row of rows) byId.set(row.id, toSummary(me.id, row));
      }
      const unread = await db
        .prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL')
        .bind(me.id)
        .first<{ n: number }>();
      const notifications = list.map((n) => {
        const pid = notificationPerson(n);
        return {
          id: n.id,
          type: n.type,
          created_at: n.created_at,
          read: n.read_at !== null,
          user: (pid && byId.get(pid)) || null,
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

  return r;
}
