/** Ad Soyad en fazla (sunucudaki sınırla aynı: api/src/validation.ts). */
export const NAME_MAX = 60;

/** Kullanıcı adı kuralı (sunucu da aynısını uygular: api/API.md 3). */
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

/** Profil tanıtım yazısı (bio) sınırı. */
export const BIO_MAX = 150;

/** Bio: baştaki/sondaki boşluk atılır, art arda 2'den fazla boş satır teke iner. */
export function normalizeBio(input: string): string {
  return input.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Kod alanındaki rakam dışı karakterleri atar. */
export function digitsOnly(input: string): string {
  return input.replace(/\D/g, '');
}

export type SignUpForm = { fullName: string; username: string; password: string; passwordAgain: string };
export type SignUpErrors = Partial<Record<keyof SignUpForm, string>>;

/** Kayıt formu alan alan denetimi. Boş nesne = form geçerli. */
export function validateSignUp(form: SignUpForm): SignUpErrors {
  const errors: SignUpErrors = {};
  if (!form.fullName.trim()) errors.fullName = 'Adını yaz.';
  if (!form.username.trim()) errors.username = 'Kullanıcı adı seç.';
  else if (!isValidUsername(form.username)) errors.username = USERNAME_RULE_MESSAGE;
  if (form.password.length < MIN_PASSWORD_LENGTH) errors.password = 'Şifre en az 8 karakter olmalı.';
  else if (form.password.length > MAX_PASSWORD_LENGTH) errors.password = `Şifre en fazla ${MAX_PASSWORD_LENGTH} karakter olabilir.`;
  if (!form.passwordAgain) errors.passwordAgain = 'Şifreni tekrar yaz.';
  else if (form.passwordAgain !== form.password) errors.passwordAgain = 'Şifreler aynı değil.';
  return errors;
}
