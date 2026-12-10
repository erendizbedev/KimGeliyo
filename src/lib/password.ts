import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 as nobleSha256 } from '@noble/hashes/sha2.js';

/** Eski şifre karması: tuzlu, 1000 tur SHA-256. Düz şifre hiçbir yerde saklanmaz. */
export const HASH_ROUNDS = 1000;

/** UTF-8 metnin SHA-256 özetini küçük harf hex olarak döner. */
export type Sha256Hex = (data: string) => Promise<string>;

export async function hashPassword(
  password: string,
  salt: string,
  sha256: Sha256Hex,
  rounds = HASH_ROUNDS,
): Promise<string> {
  let h = await sha256(`${salt}:${password}`);
  for (let i = 1; i < rounds; i++) h = await sha256(`${salt}:${h}`);
  return h;
}

/** Zamanlama farkı vermeden iki karmayı karşılaştırır. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Güncel şifre karması: PBKDF2-HMAC-SHA256 (saf JS, @noble/hashes).
 * Eski kayıtlar ('sha256x1000') girişte doğrulanır ve bu biçime yükseltilir.
 */
export const PBKDF2_ALGO = 'pbkdf2-sha256';
export const PBKDF2_ITERATIONS = 10_000;

export type PasswordRecord = {
  salt: string;
  hash: string;
  /** Yoksa eski biçim: tuzlu 1000 tur SHA-256. */
  algo?: typeof PBKDF2_ALGO;
  iter?: number;
};

export async function pbkdf2Hex(password: string, salt: string, iterations: number): Promise<string> {
  const key = await pbkdf2Async(nobleSha256, password, salt, { c: iterations, dkLen: 32, asyncTick: 16 });
  return bytesToHex(key);
}

/** Yeni şifre için güncel biçimde kayıt üretir. */
export async function createPasswordRecord(password: string, salt: string): Promise<Required<PasswordRecord>> {
  return { salt, algo: PBKDF2_ALGO, iter: PBKDF2_ITERATIONS, hash: await pbkdf2Hex(password, salt, PBKDF2_ITERATIONS) };
}

/** Şifreyi kayda göre doğrular (eski ve yeni biçim). */
export async function verifyPassword(password: string, record: PasswordRecord, sha256: Sha256Hex): Promise<boolean> {
  const hash =
    record.algo === PBKDF2_ALGO
      ? await pbkdf2Hex(password, record.salt, record.iter ?? PBKDF2_ITERATIONS)
      : await hashPassword(password, record.salt, sha256);
  return safeEqual(hash, record.hash);
}

/** Kayıt eski biçimdeyse ya da tur sayısı düşükse true: başarılı girişte yeniden karılır. */
export function needsRehash(record: PasswordRecord): boolean {
  return record.algo !== PBKDF2_ALGO || (record.iter ?? 0) < PBKDF2_ITERATIONS;
}
