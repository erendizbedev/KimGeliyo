/** Şifre karması: tuzlu, 1000 tur SHA-256. Düz şifre hiçbir yerde saklanmaz. */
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
