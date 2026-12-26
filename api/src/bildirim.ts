/** Uygulama içi bildirim yazma. Aralarında (hangi yönde olursa olsun) engel olan kişilere yazılmaz. */

/** SQL: rastgele UUID v4 (çok alıcıya tek sorguda yazabilmek için; ücretsiz D1'de istek başına 50 sorgu sınırı var). */
export const SQL_UUID = `lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-8' || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))`;

/** SQL koşulu: a ile b arasında iki yönden birinde engel var. */
export const blockedBetween = (a: string, b: string) =>
  `(EXISTS (SELECT 1 FROM blocks WHERE blocker_id = ${a} AND blocked_id = ${b}) OR EXISTS (SELECT 1 FROM blocks WHERE blocker_id = ${b} AND blocked_id = ${a}))`;

export async function hasBlock(db: D1Database, a: string, b: string): Promise<boolean> {
  return !!(await db.prepare(`SELECT 1 WHERE ${blockedBetween('?1', '?2')}`).bind(a, b).first());
}

/** Bildirimi yapan kişi: takip isteğinde "from", diğerlerinde "by". */
export const actorOf = (payload: Record<string, unknown>) => String(payload.by ?? payload.from ?? '');

export function notifyStmt(db: D1Database, userIds: string[], type: string, payload: Record<string, string | boolean>, t: number) {
  return db
    .prepare(
      `INSERT INTO notifications (id, user_id, type, payload, read_at, created_at)
       SELECT ${SQL_UUID}, j.value, ?2, ?3, NULL, ?4 FROM json_each(?1) j WHERE NOT ${blockedBetween('j.value', '?5')}`,
    )
    .bind(JSON.stringify(userIds), type, JSON.stringify(payload), t, actorOf(payload));
}

export async function notify(db: D1Database, to: string | string[], type: string, payload: Record<string, string | boolean>, t: number) {
  const ids = Array.isArray(to) ? to : [to];
  if (ids.length) await notifyStmt(db, ids, type, payload, t).run();
}
