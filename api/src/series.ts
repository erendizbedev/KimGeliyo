import type { Env } from './auth';
import { blockedBetween, SQL_UUID } from './bildirim';
import { MAX_INVITEES } from './events';
import { hasEntitlement, isPremiumTestUsername, TR_OFFSET_MS } from './premium';
import { MAX_PUSHES_PER_REQUEST, sendPush } from './push';

/**
 * Tekrarlayan etkinlikler (seri). Sonraki tekrar, öncekinin saati geçtikten sonra kurulur: sahip
 * kapatınca hemen, kapatmazsa saatlik işte (scheduled). İkisi aynı işlevi kullanır; aynı sıra
 * numarası iki kez yazılamaz (tekil dizin ve last_no koşulu).
 */

export const REPEATS = ['weekly', 'biweekly', 'monthly'] as const;
export type Repeat = (typeof REPEATS)[number];
export const isRepeat = (v: unknown): v is Repeat => typeof v === 'string' && (REPEATS as readonly string[]).includes(v);

/**
 * Bir saatlik işte en çok bu kadar seri (en eskisi önce; kalanı sonraki saate). Ücretsiz D1'de çalışma
 * başına 50 sorgu sınırı var: 1 okuma + seri başına en çok 5 yazma ve 4 push sorgusu.
 */
export const SERIES_PER_RUN = 5;
/** Sahibin Premium'u bitmişse seriye bu kadar sonra yeniden bakılır. */
const PREMIUM_RECHECK_MS = 6 * 60 * 60_000;
const RETRY_MS = 30 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

/** Türkiye saatine göre ayın günü (1-31). */
export const trDay = (at: number) => new Date(at + TR_OFFSET_MS).getUTCDate();

/** last'tan sonraki ilk gelecek tekrar (aynı gün ve saat, Türkiye saati); geçmişte kalanlar atlanır. */
export function nextOccurrence(last: number, repeat: Repeat, day: number, now: number): number {
  const after = Math.max(last, now);
  if (repeat !== 'monthly') {
    const step = (repeat === 'weekly' ? 7 : 14) * DAY_MS;
    return last + (Math.floor((after - last) / step) + 1) * step;
  }
  const d = new Date(last + TR_OFFSET_MS);
  const e = new Date(after + TR_OFFSET_MS);
  const time = (((last + TR_OFFSET_MS) % DAY_MS) + DAY_MS) % DAY_MS;
  const at = (k: number) => {
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + k;
    const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return Date.UTC(y, m, Math.min(day, lastDay)) + time - TR_OFFSET_MS;
  };
  const months = (e.getUTCFullYear() - d.getUTCFullYear()) * 12 + e.getUTCMonth() - d.getUTCMonth();
  const k = Math.max(1, months);
  return at(k) > after ? at(k) : at(k + 1);
}

export function insertSeriesStmt(db: D1Database, s: { id: string; ownerId: string; repeat: Repeat; startsAt: number }, t: number) {
  return db
    .prepare('INSERT INTO event_series (id, owner_id, repeat, active, day, last_no, last_at, due_at, created_at) VALUES (?, ?, ?, 1, ?, 1, ?, ?, ?)')
    .bind(s.id, s.ownerId, s.repeat, trDay(s.startsAt), s.startsAt, s.startsAt, t);
}

/** Serinin son tekrarı silinmeden önce: sonraki tekrara kopyalanacaklar seride saklanır. */
export function keepTemplateStmts(db: D1Database, eventId: string, seriesId: string, no: number) {
  const isLast = 'EXISTS (SELECT 1 FROM event_series WHERE id = ?1 AND last_no = ?2 AND active = 1)';
  return [
    db
      .prepare(
        `UPDATE event_series SET template = (
           SELECT json_object('reason', reason, 'title', title, 'location_name', location_name, 'location_address', location_address,
             'details', details, 'notes', notes, 'invite_card_id', invite_card_id, 'parola_hash', parola_hash) FROM events WHERE id = ?3)
         WHERE id = ?1 AND last_no = ?2 AND active = 1`,
      )
      .bind(seriesId, no, eventId),
    db
      .prepare(
        `INSERT OR IGNORE INTO event_series_invitees (series_id, user_id)
         SELECT ?1, user_id FROM event_invitees WHERE event_id = ?3 AND ${isLast} ORDER BY created_at, rowid`,
      )
      .bind(seriesId, no, eventId),
  ];
}

type DueSeries = {
  id: string;
  owner_id: string;
  repeat: Repeat;
  day: number;
  last_no: number;
  last_at: number;
  has_template: number;
  username: string;
  entitled: number;
};
type Created = { event: string; by: string };

const dueSelect = (where: string) =>
  `SELECT s.id, s.owner_id, s.repeat, s.day, s.last_no, s.last_at, s.template IS NOT NULL AS has_template, u.username, ${hasEntitlement('u.id', '?1')} AS entitled
   FROM event_series s JOIN users u ON u.id = s.owner_id WHERE s.active = 1 AND ${where}`;

const ownerPremium = (s: DueSeries) => !!s.entitled || isPremiumTestUsername(s.username);

/** Sonraki tekrarı kurar. Bu sırada seri değiştiyse ya da tekrar zaten kurulduysa null. Aylık hak düşmez. */
async function createNext(db: D1Database, s: DueSeries, t: number): Promise<Created | null> {
  const id = crypto.randomUUID();
  const startsAt = nextOccurrence(s.last_at, s.repeat, s.day, t);
  const made = 'EXISTS (SELECT 1 FROM events WHERE id = ?1)';
  const copy = (col: string) => `COALESCE(e.${col}, json_extract(s.template, '$.${col}'))`;
  const stmts = [
    db
      .prepare(
        `INSERT INTO events (id, owner_id, reason, title, starts_at, location_name, location_address, details, notes, created_at, invite_card_id, parola_hash, series_id, series_no)
         SELECT ?1, s.owner_id, ${copy('reason')}, ${copy('title')}, ?2, ${copy('location_name')}, ${copy('location_address')}, ${copy('details')}, ${copy('notes')}, ?3,
           ${copy('invite_card_id')}, ${copy('parola_hash')}, s.id, s.last_no + 1
         FROM event_series s LEFT JOIN events e ON e.series_id = s.id AND e.series_no = s.last_no
         WHERE s.id = ?4 AND s.active = 1 AND s.last_no = ?5 AND s.last_at = ?6 AND s.repeat = ?7`,
      )
      .bind(id, startsAt, t, s.id, s.last_no, s.last_at, s.repeat),
    db
      .prepare(
        `INSERT INTO event_invitees (event_id, user_id, rsvp, created_at)
         SELECT ?1, x.user_id, 'pending', ?2 FROM (
           SELECT i.user_id, i.created_at AS a, i.rowid AS b FROM events e JOIN event_invitees i ON i.event_id = e.id WHERE e.series_id = ?3 AND e.series_no = ?4
           UNION ALL SELECT user_id, 0, rowid FROM event_series_invitees WHERE series_id = ?3 AND ?6 = 1
         ) x WHERE ${made} AND NOT ${blockedBetween('x.user_id', '?5')} ORDER BY x.a, x.b LIMIT ${MAX_INVITEES}`,
      )
      .bind(id, t, s.id, s.last_no, s.owner_id, s.has_template),
    db
      .prepare(
        `INSERT INTO notifications (id, user_id, type, payload, read_at, created_at)
         SELECT ${SQL_UUID}, user_id, 'event_invite', ?2, NULL, ?3 FROM event_invitees WHERE event_id = ?1`,
      )
      .bind(id, JSON.stringify({ event: id, by: s.owner_id }), t),
    db
      .prepare(`UPDATE event_series SET last_no = last_no + 1, last_at = ?2, due_at = ?2, template = NULL WHERE id = ?3 AND ${made}`)
      .bind(id, startsAt, s.id),
  ];
  if (s.has_template) stmts.push(db.prepare(`DELETE FROM event_series_invitees WHERE series_id = ?2 AND ${made}`).bind(id, s.id));
  const [res] = await db.batch(stmts);
  return res.meta.changes > 0 ? { event: id, by: s.owner_id } : null;
}

/** Yeni tekrarın davet push'u; hata yalnızca kaydedilir. */
export async function pushInvites(env: Env, made: Created, limit = MAX_PUSHES_PER_REQUEST): Promise<void> {
  if (!env.FCM_SERVICE_ACCOUNT) return;
  try {
    const ids = (await env.DB.prepare('SELECT user_id FROM event_invitees WHERE event_id = ?').bind(made.event).all<{ user_id: string }>()).results;
    if (ids.length) await sendPush(env.DB, env.FCM_SERVICE_ACCOUNT, ids.map((i) => i.user_id), 'event_invite', made, limit);
  } catch (e) {
    console.error('push', e);
  }
}

/** Kapatmadan sonra: sıradaki tekrar. Kapatmayı asla bozmaz (hata olursa saatlik iş yeniden dener). */
export async function nextAfterClose(db: D1Database, seriesId: string, t: number): Promise<Created | null> {
  try {
    const s = await db.prepare(dueSelect('s.id = ?2 AND s.last_at <= ?1')).bind(t, seriesId).first<DueSeries>();
    return s && ownerPremium(s) ? await createNext(db, s, t) : null;
  } catch (e) {
    console.error('seri', seriesId, e);
    return null;
  }
}

/** Saatlik iş: saati geçmiş tekrarların sonrakini kurar. Bir serinin hatası diğerlerini durdurmaz. */
export async function runSeries(env: Env, t: number): Promise<number> {
  const db = env.DB;
  const due = (await db.prepare(`${dueSelect('s.due_at <= ?1')} ORDER BY s.due_at LIMIT ?2`).bind(t, SERIES_PER_RUN).all<DueSeries>()).results;
  const later = (s: DueSeries, ms: number) =>
    db.prepare('UPDATE event_series SET due_at = ? WHERE id = ? AND last_no = ? AND last_at = ?').bind(t + ms, s.id, s.last_no, s.last_at).run();
  const created: Created[] = [];
  for (const s of due) {
    try {
      if (!ownerPremium(s)) {
        await later(s, PREMIUM_RECHECK_MS);
        continue;
      }
      const made = await createNext(db, s, t);
      if (made) created.push(made);
    } catch (e) {
      console.error('seri', s.id, e);
      // Sıranın sonuna geçsin; hep aynı bozuk seri diğerlerinin yerini tutmasın.
      await later(s, RETRY_MS).catch((x) => console.error('seri', s.id, x));
    }
  }
  // Önce bütün tekrarlar kurulur, sonra push (dış istek sınırı hepsine paylaştırılır).
  for (const made of created) await pushInvites(env, made, Math.floor(MAX_PUSHES_PER_REQUEST / created.length));
  return created.length;
}
