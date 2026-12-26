/**
 * Hatalı deneme kısıtı (login_attempts tablosu). Uygulamadaki login-throttle.ts ile aynı
 * mantık: serbest deneme sayısından sonra her hatada bekleme ikiye katlanır (en çok 15 dk).
 * Olmayan kullanıcı adları da sayılır; kısıt hesabın varlığını ele vermez.
 */
export const BASE_LOCK_MS = 30_000;
export const MAX_LOCK_MS = 15 * 60_000;
export const ATTEMPT_TTL_MS = 24 * 60 * 60_000;

export function lockDuration(fails: number, free: number): number {
  if (fails < free) return 0;
  return Math.min(MAX_LOCK_MS, BASE_LOCK_MS * 2 ** (fails - free));
}

type Row = { attempts: number; locked_until: number | null; updated_at: number };

async function read(db: D1Database, key: string, now: number): Promise<Row | null> {
  const row = await db.prepare('SELECT attempts, locked_until, updated_at FROM login_attempts WHERE key = ?').bind(key).first<Row>();
  if (!row) return null;
  // Uzun süredir hareketsiz ve kilitsiz kayıt sıfırdan başlar.
  if (now - row.updated_at >= ATTEMPT_TTL_MS && (row.locked_until ?? 0) <= now) return null;
  return row;
}

/** Kalan bekleme süresi (ms); 0 ise deneme serbest. */
export async function remainingLock(db: D1Database, key: string, now: number): Promise<number> {
  const row = await read(db, key, now);
  return row ? Math.max(0, (row.locked_until ?? 0) - now) : 0;
}

export async function recordFailure(db: D1Database, key: string, now: number, free: number): Promise<void> {
  const fails = ((await read(db, key, now))?.attempts ?? 0) + 1;
  const lock = lockDuration(fails, free);
  await db
    .prepare(
      `INSERT INTO login_attempts (key, attempts, locked_until, updated_at) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT(key) DO UPDATE SET attempts = ?2, locked_until = ?3, updated_at = ?4`,
    )
    .bind(key, fails, lock ? now + lock : null, now)
    .run();
}

export async function clearAttempts(db: D1Database, key: string): Promise<void> {
  await db.prepare('DELETE FROM login_attempts WHERE key = ?').bind(key).run();
}

/** Sabit pencereli sayaç (ör. bir IP'den saatte en çok N kayıt). true: sınır aşıldı. */
export async function hitWindow(db: D1Database, key: string, now: number, limit: number, windowMs: number): Promise<number> {
  const row = await db.prepare('SELECT attempts, locked_until, updated_at FROM login_attempts WHERE key = ?').bind(key).first<Row>();
  const windowEnd = row?.locked_until ?? 0;
  if (row && windowEnd > now) {
    if (row.attempts >= limit) return windowEnd - now;
    await db.prepare('UPDATE login_attempts SET attempts = attempts + 1, updated_at = ? WHERE key = ?').bind(now, key).run();
    return 0;
  }
  await db
    .prepare(
      `INSERT INTO login_attempts (key, attempts, locked_until, updated_at) VALUES (?1, 1, ?2, ?3)
       ON CONFLICT(key) DO UPDATE SET attempts = 1, locked_until = ?2, updated_at = ?3`,
    )
    .bind(key, now + windowMs, now)
    .run();
  return 0;
}

/** Sabit pencereli sayaç dolu mu (sayacı artırmaz); kalan bekleme ms, 0 ise serbest. */
export async function windowLeft(db: D1Database, key: string, now: number, limit: number): Promise<number> {
  const row = await db.prepare('SELECT attempts, locked_until, updated_at FROM login_attempts WHERE key = ?').bind(key).first<Row>();
  return row && row.attempts >= limit ? Math.max(0, (row.locked_until ?? 0) - now) : 0;
}
