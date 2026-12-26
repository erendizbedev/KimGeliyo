import { Hono } from 'hono';

import { body, fail, str, type Env } from './auth';
import { authed, LIST_LIMIT, paramId, people, PERSON_COLS, toSummary, validId, viewerOf } from './people';
import { hitWindow, windowLeft } from './throttle';

/** Engelleme (/users/:id/block, /me/blocks) ve şikâyet (/reports). */

export const REPORTS_PER_DAY = 20;
export const MAX_REPORT_NOTE = 500;
export const REPORT_REASONS: readonly string[] = ['spam', 'taciz', 'uygunsuz', 'sahte', 'diger'];
const DAY = 24 * 60 * 60_000;

export function blockRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();
  const auth = authed(now);

  // Engel iki yönlü takibi ve istekleri siler. Ortak eski etkinlikler durur.
  r.post(
    '/:id/block',
    auth(async (c, me, t) => {
      const id = paramId(c);
      const db = c.env.DB;
      if (id === me.id) return fail(c, 400, 'cannot_block_self');
      if (!validId(id) || !(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first())) return fail(c, 404, 'user_not_found');
      const silinecek = (table: string, a: string, b: string) =>
        db.prepare(`DELETE FROM ${table} WHERE (${a} = ?1 AND ${b} = ?2) OR (${a} = ?2 AND ${b} = ?1)`).bind(me.id, id);
      await db.batch([
        db.prepare('INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)').bind(me.id, id, t),
        silinecek('follows', 'follower_id', 'followee_id'),
        silinecek('follow_requests', 'requester_id', 'target_id'),
        // Artık işe yaramayan takip bildirimleri (iki yönde) ve engellenenin yorum bildirimleri de kalkar.
        db
          .prepare(
            `DELETE FROM notifications WHERE (user_id = ?1 AND type IN ('follow_request', 'follow_accepted', 'event_comment') AND instr(payload, ?2) > 0)
               OR (user_id = ?2 AND type IN ('follow_request', 'follow_accepted') AND instr(payload, ?1) > 0)`,
          )
          .bind(me.id, id),
      ]);
      return c.json({ blocked: true });
    }),
  );

  r.delete(
    '/:id/block',
    auth(async (c, me) => {
      const id = paramId(c);
      const db = c.env.DB;
      if (id === me.id) return fail(c, 400, 'cannot_block_self');
      if (!validId(id) || !(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first())) return fail(c, 404, 'user_not_found');
      await db.prepare('DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?').bind(me.id, id).run();
      return c.json({ blocked: false });
    }),
  );

  return r;
}

export function myBlockRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();
  r.get(
    '/blocks',
    authed(now)(async (c, me) => {
      const rows = await people(
        c.env.DB,
        `SELECT ${PERSON_COLS} FROM blocks b JOIN users u ON u.id = b.blocked_id
         WHERE b.blocker_id = ?1 ORDER BY b.created_at DESC, u.username LIMIT ?2`,
        me.id,
        LIST_LIMIT,
      );
      return c.json({ users: rows.map((row) => toSummary(viewerOf(c, me), row)) });
    }),
  );
  return r;
}

export function reportRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();
  r.post(
    '/',
    authed(now)(async (c, me, t) => {
      const b = await body(c);
      const db = c.env.DB;
      const type = str(b.target_type);
      const id = str(b.target_id).toLowerCase();
      const reason = str(b.reason);
      if (!['user', 'comment', 'event'].includes(type) || !id || !REPORT_REASONS.includes(reason)) return fail(c, 400, 'invalid_report');
      if (b.note !== undefined && b.note !== null && typeof b.note !== 'string') return fail(c, 400, 'invalid_report');
      const note = str(b.note).trim();
      if (note.length > MAX_REPORT_NOTE) return fail(c, 400, 'invalid_report');

      // Göremediği hedef "yok" sayılır. Aynı hedefe ikinci şikâyet yeni kayıt açmaz.
      const already = await db.prepare('SELECT 1 FROM reports WHERE reporter_id = ? AND target_type = ? AND target_id = ?').bind(me.id, type, id).first();
      if (already) return c.json({ ok: true }, 200);
      const key = `sikayet:u:${me.id}`;
      const wait = await windowLeft(db, key, t, REPORTS_PER_DAY);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);
      const gorunur = 'AND (e.owner_id = ?1 OR EXISTS (SELECT 1 FROM event_invitees WHERE event_id = e.id AND user_id = ?1))';
      const sql: Record<string, string> = {
        user: `SELECT u.id AS uid FROM users u WHERE u.id = ?2 AND NOT EXISTS (SELECT 1 FROM blocks WHERE blocker_id = u.id AND blocked_id = ?1
                 AND NOT EXISTS (SELECT 1 FROM blocks WHERE blocker_id = ?1 AND blocked_id = u.id))`,
        event: `SELECT e.owner_id AS uid FROM events e WHERE e.id = ?2 ${gorunur}`,
        comment: `SELECT c.author_id AS uid FROM comments c JOIN events e ON e.id = c.event_id WHERE c.id = ?2 ${gorunur}
                 AND NOT EXISTS (SELECT 1 FROM blocks WHERE blocker_id = ?1 AND blocked_id = c.author_id)`,
      };
      const target = validId(id) ? await db.prepare(sql[type]).bind(me.id, id).first<{ uid: string }>() : null;
      if (!target) return fail(c, 404, 'target_not_found');
      // Kendini şikâyet edemez.
      if (target.uid === me.id) return fail(c, 400, 'invalid_report');
      await hitWindow(db, key, t, REPORTS_PER_DAY, DAY);
      await db
        .prepare('INSERT OR IGNORE INTO reports (id, reporter_id, target_type, target_id, target_user_id, reason, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), me.id, type, id, target.uid, reason, note || null, t)
        .run();
      return c.json({ ok: true }, 201);
    }),
  );
  return r;
}
