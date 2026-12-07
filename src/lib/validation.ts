/** Kullanıcı adı kuralı (yerel hesap servisi de aynısını uygular). */
export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;
export const USERNAME_RULE_MESSAGE =
  'Kullanıcı adı 3-20 karakter olmalı; sadece küçük harf, rakam, _ ve . kullanılabilir.';
export const MIN_PASSWORD_LENGTH = 8;
/** Çok uzun şifre karma hesabını gereksiz uzatmasın. */
export const MAX_PASSWORD_LENGTH = 128;

/** Kullanıcı adını karşılaştırma/kayıt biçimine getirir (Türkçe büyük İ/I güvenli). */
export function normalizeUsername(input: string): string {
  return input.trim().toLocaleLowerCase('en-US');
}

export function isValidUsername(input: string): boolean {
  return USERNAME_RE.test(normalizeUsername(input));
}

export function normalizeEmail(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(input));
}

/** Kod alanındaki rakam dışı karakterleri atar. */
export function digitsOnly(input: string): string {
  return input.replace(/\D/g, '');
}
