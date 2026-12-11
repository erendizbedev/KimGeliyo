/**
 * Şifre karması: PBKDF2-HMAC-SHA256 (WebCrypto). Düz şifre hiçbir yerde saklanmaz.
 * Kayıt biçimi: "pbkdf2-sha256$<tur>$<tuz hex>$<karma hex>".
 * Workers'ta PBKDF2 en çok 100.000 tur kabul eder; ücretsiz plandaki işlemci süresi
 * sınırı için varsayılan daha düşük tutulur. Tur artırılırsa eski kayıtlar girişte yükseltilir.
 */
export const PBKDF2_ALGO = 'pbkdf2-sha256';
export const DEFAULT_ITERATIONS = 20_000;
export const MAX_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const KEY_BITS = 256;

export function toHex(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function iterationsFrom(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 10_000 && n <= MAX_ITERATIONS ? n : DEFAULT_ITERATIONS;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, KEY_BITS);
  return toHex(bits);
}

export async function hashPassword(password: string, iterations = DEFAULT_ITERATIONS): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  return `${PBKDF2_ALGO}$${iterations}$${toHex(salt)}$${await derive(password, salt, iterations)}`;
}

type Parsed = { iterations: number; salt: Uint8Array; hash: string };

function parse(record: string): Parsed | null {
  const [algo, iter, salt, hash] = record.split('$');
  const iterations = Number(iter);
  if (algo !== PBKDF2_ALGO || !Number.isInteger(iterations) || iterations < 1 || iterations > MAX_ITERATIONS) return null;
  if (!/^[0-9a-f]{32}$/.test(salt ?? '') || !/^[0-9a-f]{64}$/.test(hash ?? '')) return null;
  return { iterations, salt: fromHex(salt), hash };
}

/** Zamanlama farkı vermeden karşılaştırır. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const DUMMY: Parsed = { iterations: DEFAULT_ITERATIONS, salt: new Uint8Array(SALT_BYTES), hash: '0'.repeat(64) };

/** Kayıt yoksa (null) da aynı iş yapılır: yanıt süresi hesabın varlığını ele vermesin. */
export async function verifyPassword(password: string, record: string | null): Promise<boolean> {
  const parsed = (record && parse(record)) || DUMMY;
  const ok = safeEqual(await derive(password, parsed.salt, parsed.iterations), parsed.hash);
  return ok && parsed !== DUMMY;
}

export function needsRehash(record: string, iterations: number): boolean {
  const parsed = parse(record);
  return !parsed || parsed.iterations < iterations;
}

/** Oturum anahtarı: 32 rastgele bayt, base64url. */
export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Veritabanında anahtarın kendisi değil SHA-256 özeti tutulur. */
export async function tokenId(token: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));
}
