type ErrorLike = { message?: string; code?: string; status?: number; name?: string } | null | undefined;

export const NETWORK_ERROR_MESSAGE = 'İnternet bağlantısı yok ya da sunucuya ulaşılamadı.';

/** Hata bir ağ/bağlantı hatası mı (uçak modu, sunucuya ulaşılamıyor vb.)? */
export function isNetworkError(error: ErrorLike): boolean {
  if (!error) return false;
  const msg = (error.message ?? '').toLowerCase();
  return (
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('network error') ||
    msg.includes('timed out') ||
    msg.includes('timeout')
  );
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Kullanıcı adı veya şifre hatalı.',
  username_taken: 'Bu kullanıcı adı alınmış. Başka bir tane dene.',
  invalid_username: 'Kullanıcı adı 3-20 karakter olmalı; sadece küçük harf, rakam, _ ve . kullanılabilir.',
  weak_password: 'Şifre en az 8 karakter olmalı.',
  missing_name: 'Adını yaz.',
  not_signed_in: 'Oturum bulunamadı. Tekrar giriş yap.',
  not_supported: 'Bu özellik henüz açık değil.',
};

/** Kimlik doğrulama hatalarını Türkçe metne çevirir. */
export function authErrorMessage(error: ErrorLike): string {
  if (!error) return '';
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  const known = error.code ? MESSAGES[error.code] : undefined;
  if (known) return known;
  return error.message || 'Bir hata oluştu.';
}

/** catch bloğundaki bilinmeyen hatayı kullanıcıya gösterilecek metne çevirir. */
export function errorToMessage(e: unknown, fallback = 'Bir hata oluştu.'): string {
  if (e && typeof e === 'object') return authErrorMessage(e as ErrorLike) || fallback;
  if (typeof e === 'string' && e) return e;
  return fallback;
}
