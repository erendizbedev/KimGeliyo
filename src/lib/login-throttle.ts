/**
 * Hatalı giriş kısıtı: ilk 5 hatalı denemeden sonra her yeni hatada bekleme süresi
 * ikiye katlanır (30 sn, 1 dk, 2 dk ... en çok 15 dk). Kullanıcı adı başına tutulur;
 * olmayan kullanıcı adları da sayılır, böylece kısıt hesabın varlığını ele vermez.
 */
export const FREE_ATTEMPTS = 5;
export const BASE_LOCK_MS = 30_000;
export const MAX_LOCK_MS = 15 * 60_000;
/** Bu süreden eski kayıtlar silinir. */
export const ATTEMPT_TTL_MS = 24 * 60 * 60_000;
/** Depoda tutulacak en çok kullanıcı adı. */
export const MAX_TRACKED = 100;

export type Attempt = { fails: number; until: number; last: number };
export type AttemptMap = Record<string, Attempt>;

export function lockDuration(fails: number): number {
  if (fails < FREE_ATTEMPTS) return 0;
  return Math.min(MAX_LOCK_MS, BASE_LOCK_MS * 2 ** (fails - FREE_ATTEMPTS));
}

/** Kalan bekleme süresi (ms); 0 ise deneme serbest. */
export function remainingLock(map: AttemptMap, username: string, now: number): number {
  const a = map[username];
  return a ? Math.max(0, a.until - now) : 0;
}

export function recordFailure(map: AttemptMap, username: string, now: number): AttemptMap {
  const fails = (map[username]?.fails ?? 0) + 1;
  return prune({ ...map, [username]: { fails, until: now + lockDuration(fails), last: now } }, now);
}

export function clearAttempts(map: AttemptMap, username: string): AttemptMap {
  if (!(username in map)) return map;
  const next = { ...map };
  delete next[username];
  return next;
}

/** Eski ve fazla kayıtları atar; bozuk girdileri yok sayar. */
export function prune(map: AttemptMap, now: number): AttemptMap {
  const entries = Object.entries(map)
    .filter(([, a]) => isAttempt(a) && (now - a.last < ATTEMPT_TTL_MS || a.until > now))
    .sort(([, x], [, y]) => y.last - x.last)
    .slice(0, MAX_TRACKED);
  return Object.fromEntries(entries);
}

export function parseAttempts(raw: string | null, now: number): AttemptMap {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? prune(parsed as AttemptMap, now) : {};
  } catch {
    return {};
  }
}

function isAttempt(a: unknown): a is Attempt {
  if (!a || typeof a !== 'object') return false;
  const { fails, until, last } = a as Attempt;
  return [fails, until, last].every((n) => typeof n === 'number' && Number.isFinite(n));
}
