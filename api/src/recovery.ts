/**
 * Kurtarma kodu: hesapta e-posta/telefon olmadığı için şifre yalnızca bu kodla sıfırlanır.
 * 20 karakter, karışmayan 32 harflik alfabeden (I, O, 0, 1 yok) → 100 bit rastgelelik.
 * Gösterim: XXXXX-XXXXX-XXXXX-XXXXX. Veritabanında yalnızca SHA-256 özeti tutulur;
 * rastgelelik yüksek olduğu için yavaş karma gerekmez.
 */
import { safeEqual, toHex } from './password';

export const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const RECOVERY_LENGTH = 20;
const PREFIX = 'sha256$';

export function newRecoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(RECOVERY_LENGTH));
  const chars = Array.from(bytes, (b) => RECOVERY_ALPHABET[b & 31]).join('');
  return chars.match(/.{5}/g)!.join('-');
}

/** Büyük harfe çevirir, tire ve boşlukları atar. */
export function normalizeRecoveryCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]+/g, '');
}

export async function hashRecoveryCode(code: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalizeRecoveryCode(code)));
  return PREFIX + toHex(digest);
}

const DUMMY = PREFIX + '0'.repeat(64);

/** Kayıt yoksa da aynı iş yapılır: yanıt hesabın ya da kodun varlığını ele vermesin. */
export async function verifyRecoveryCode(code: string, record: string | null): Promise<boolean> {
  const normalized = normalizeRecoveryCode(code);
  const valid = normalized.length === RECOVERY_LENGTH && [...normalized].every((ch) => RECOVERY_ALPHABET.includes(ch));
  const candidate = await hashRecoveryCode(valid ? normalized : '');
  const ok = safeEqual(candidate, record ?? DUMMY);
  return ok && valid && record !== null;
}
