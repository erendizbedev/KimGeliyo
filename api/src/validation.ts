/** Uygulamadaki kurallarla aynı (src/lib/validation.ts, src/lib/zodiac.ts). */
export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const NAME_MAX = 60;
export const BIO_MAX = 150;
export const MIN_BIRTH_YEAR = 1900;
/** Profildeki şehir (konum rozeti) en çok 40 karakter. */
export const CITY_MAX = 40;
/** Sevdiği etkinlikler: en çok 3 sebep. */
export const FAVORITE_REASONS_MAX = 3;

/** Şehir: baştaki/sondaki boşluk atılır, aradaki boşluklar teke iner. */
export function normalizeCity(input: string): string {
  return input.replace(/\s+/g, ' ').trim();
}

export function normalizeUsername(input: string): string {
  return input.trim().toLocaleLowerCase('en-US');
}

export function isValidUsername(input: string): boolean {
  return USERNAME_RE.test(normalizeUsername(input));
}

export function normalizeBio(input: string): string {
  return input.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Türkiye saatine göre bugünün tarihi "YYYY-AA-GG". */
function todayTR(now: number): string {
  return new Date(now + 3 * 60 * 60_000).toISOString().slice(0, 10);
}

export function isValidBirthDate(value: unknown, now = Date.now()): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < MIN_BIRTH_YEAR || m < 1 || m > 12 || d < 1) return false;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (d > daysInMonth) return false;
  return value <= todayTR(now);
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
