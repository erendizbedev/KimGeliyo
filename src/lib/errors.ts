type ErrorLike = { message?: string; code?: string; status?: number; name?: string } | null | undefined;

export const NETWORK_ERROR_MESSAGE = 'İnternet bağlantısı yok ya da sunucuya ulaşılamadı.';

/** Hata bir ağ/bağlantı hatası mı (uçak modu, sunucuya ulaşılamıyor vb.)? */
export function isNetworkError(error: ErrorLike): boolean {
  if (!error) return false;
  const msg = (error.message ?? '').toLowerCase();
  return (
    error.name === 'AuthRetryableFetchError' ||
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('network error') ||
    msg.includes('timed out') ||
    msg.includes('timeout')
  );
}

/** Supabase hata mesajlarını Türkçeye çevirir. */
export function authErrorMessage(error: ErrorLike): string {
  if (!error) return '';
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  if (code === '23505') return 'Bu kullanıcı adı alınmış. Başka bir tane dene.';
  if (code === 'invalid_credentials' || msg.includes('invalid login')) return 'E-posta veya şifre hatalı.';
  if (code === 'email_not_confirmed' || msg.includes('not confirmed')) return 'E-posta adresin henüz doğrulanmadı.';
  if (code === 'user_already_exists' || code === 'email_exists' || msg.includes('already registered'))
    return 'Bu e-posta ile zaten bir hesap var.';
  if (code === 'weak_password' || msg.includes('password should')) return 'Şifre en az 8 karakter olmalı.';
  if (code.startsWith('over_') || msg.includes('rate limit')) return 'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.';
  if (code === 'email_address_invalid' || code === 'validation_failed' || msg.includes('email address'))
    return 'Geçerli bir e-posta adresi yaz.';
  if (code === 'otp_expired' || msg.includes('expired') || msg.includes('otp') || msg.includes('token has'))
    return 'Kod hatalı ya da süresi dolmuş.';
  return error.message || 'Bir hata oluştu.';
}

/** catch bloğundaki bilinmeyen hatayı kullanıcıya gösterilecek metne çevirir. */
export function errorToMessage(e: unknown, fallback = 'Bir hata oluştu.'): string {
  if (e && typeof e === 'object') return authErrorMessage(e as ErrorLike) || fallback;
  if (typeof e === 'string' && e) return e;
  return fallback;
}
