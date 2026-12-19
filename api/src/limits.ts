/**
 * Etkinlik sınırları (9.18). Tüm değerler burada tek yerde.
 * DİKKAT: değerler ÖRNEK, Doktor onayı bekliyor.
 */
import { periodOf } from './premium';

/** Aynı sebep + aynı takvim ayı (etkinliğin kendi tarihi, TR saati): herkes, Premium dahil. Örnek, Doktor onayı bekliyor. */
export const TYPE_MONTH_LIMIT = 5;
/** Hesabın ilk günlerinde aynı sebep/ay sınırı. Örnek, Doktor onayı bekliyor. */
export const NEW_ACCOUNT_TYPE_MONTH_LIMIT = 2;
/** Premium: aynı anda açık toplam etkinlik tavanı. Örnek, Doktor onayı bekliyor. */
export const PREMIUM_OPEN_EVENT_CAP = 20;
/** Yeni hesap sayılan süre (gün). Örnek, Doktor onayı bekliyor. */
export const NEW_ACCOUNT_DAYS = 7;
/** Günlük davet: taban, yeni hesap ve sosyal puana göre kademeler. Örnek, Doktor onayı bekliyor. */
export const DAILY_INVITE_BASE = 50;
export const NEW_ACCOUNT_DAILY_INVITES = 20;
export const DAILY_INVITE_LOW = 30; // puan < LOW_SCORE
export const DAILY_INVITE_HIGH = 100; // puan >= HIGH_SCORE
export const LOW_SCORE = 30;
export const HIGH_SCORE = 70;

const DAY_MS = 24 * 60 * 60_000;
const TR_OFFSET_MS = 3 * 60 * 60_000;

export const isNewAccount = (createdAt: number, t: number) => t - createdAt < NEW_ACCOUNT_DAYS * DAY_MS;

export function typeMonthLimit(newAccount: boolean): number {
  return newAccount ? NEW_ACCOUNT_TYPE_MONTH_LIMIT : TYPE_MONTH_LIMIT;
}

/** Sosyal puana göre günlük davet sınırı (yeni hesapta puana bakılmaz). */
export function dailyInviteLimit(newAccount: boolean, score: number): number {
  if (newAccount) return NEW_ACCOUNT_DAILY_INVITES;
  if (score < LOW_SCORE) return DAILY_INVITE_LOW;
  if (score >= HIGH_SCORE) return DAILY_INVITE_HIGH;
  return DAILY_INVITE_BASE;
}

/** Türkiye saatine göre "YYYY-AA-GG". */
export const dayOf = (t: number) => new Date(t + TR_OFFSET_MS).toISOString().slice(0, 10);

/** Bir sonraki gün 00:00 Türkiye saati (unix ms). */
export function nextDayStart(t: number): number {
  return Math.floor((t + TR_OFFSET_MS) / DAY_MS) * DAY_MS + DAY_MS - TR_OFFSET_MS;
}

/** Ayın [başı, sonu) aralığı (unix ms, TR saati). */
export function monthRange(t: number): [number, number] {
  const d = new Date(t + TR_OFFSET_MS);
  return [Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - TR_OFFSET_MS, Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - TR_OFFSET_MS];
}

/**
 * Aynı sebep + ay sayısı: o aya düşen açık (kapanmamış, saati gelmemiş) etkinlikler
 * + o ay için açıkken silinmiş etkinlikler. Biten etkinlik yer açar.
 */
export async function typeMonthCount(db: D1Database, userId: string, reason: string, startsAt: number, t: number): Promise<number> {
  const [from, to] = monthRange(startsAt);
  const row = await db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM events WHERE owner_id = ?1 AND reason = ?2 AND starts_at >= ?3 AND starts_at < ?4
                 AND closed_at IS NULL AND starts_at > ?5)
            + (SELECT COUNT(*) FROM event_deletions WHERE user_id = ?1 AND reason = ?2 AND month = ?6) AS n`,
    )
    .bind(userId, reason, from, to, t, periodOf(startsAt))
    .first<{ n: number }>();
  return row?.n ?? 0;
}

/** Aynı anda açık (kapanmamış, saati gelmemiş) etkinlik sayısı. */
export async function openEventCount(db: D1Database, userId: string, t: number): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS n FROM events WHERE owner_id = ? AND closed_at IS NULL AND starts_at > ?')
    .bind(userId, t)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

/** Günlük davet hakkından n ayırır; sınır aşılacaksa hiçbir şey yazmaz ve false döner. */
export async function reserveInvites(db: D1Database, userId: string, day: string, n: number, limit: number): Promise<boolean> {
  if (n > limit) return false;
  const res = await db
    .prepare(
      `INSERT INTO invite_daily (user_id, day, used) VALUES (?1, ?2, ?3)
       ON CONFLICT(user_id, day) DO UPDATE SET used = used + ?3 WHERE used + ?3 <= ?4`,
    )
    .bind(userId, day, n, limit)
    .run();
  return res.meta.changes > 0;
}

export async function releaseInvites(db: D1Database, userId: string, day: string, n: number): Promise<void> {
  await db.prepare('UPDATE invite_daily SET used = MAX(0, used - ?3) WHERE user_id = ?1 AND day = ?2').bind(userId, day, n).run();
}
