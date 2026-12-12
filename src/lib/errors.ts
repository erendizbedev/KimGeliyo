import { MONTHLY_LIMIT_MESSAGE, PREMIUM_REQUIRED_MESSAGE } from '@/lib/entitlements';

type ErrorLike =
  | { message?: string; code?: string; status?: number; name?: string; retryAfterMs?: number }
  | null
  | undefined;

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

export const GENERIC_ERROR_MESSAGE = 'Bir hata oluştu. Tekrar dene.';

/** "Çok fazla deneme" metni; süre dakika ya da saniye olarak yuvarlanır. */
export function tooManyAttemptsMessage(retryAfterMs = 0): string {
  const sec = Math.max(1, Math.ceil(retryAfterMs / 1000));
  const wait = sec >= 60 ? `${Math.ceil(sec / 60)} dakika` : `${sec} saniye`;
  return `Çok fazla hatalı deneme. ${wait} sonra tekrar dene.`;
}

/** Takip isteği gibi işlemler çok sık yapılınca (sunucu 429). */
export function tooManyRequestsMessage(retryAfterMs = 0): string {
  const sec = Math.max(1, Math.ceil(retryAfterMs / 1000));
  const wait = sec >= 60 ? `${Math.ceil(sec / 60)} dakika` : `${sec} saniye`;
  return `Çok sık denedin. ${wait} sonra tekrar dene.`;
}

export const TIMEOUT_MESSAGE = 'Sunucu zamanında cevap vermedi. Biraz sonra tekrar dene.';

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Kullanıcı adı veya şifre hatalı.',
  username_taken: 'Bu kullanıcı adı alınmış. Başka bir tane dene.',
  invalid_username: 'Kullanıcı adı 3-20 karakter olmalı; sadece küçük harf, rakam, _ ve . kullanılabilir.',
  weak_password: 'Şifre 8-128 karakter olmalı.',
  missing_name: 'Adını yaz.',
  bio_too_long: 'Hakkında yazısı en fazla 150 karakter olabilir.',
  not_signed_in: 'Oturum bulunamadı. Tekrar giriş yap.',
  not_supported: 'Bu özellik henüz açık değil.',
  invalid_birth_date: 'Geçerli bir doğum tarihi seç (bugünden sonra olamaz).',
  server_unavailable: 'Sunucuya şu an ulaşılamıyor. Biraz sonra tekrar dene.',
  network_error: NETWORK_ERROR_MESSAGE,
  timeout: TIMEOUT_MESSAGE,
  cannot_follow_self: 'Kendini takip edemezsin.',
  user_not_found: 'Bu kişi bulunamadı. Hesabını kapatmış olabilir.',
  request_not_found: 'Bu istek artık yok. Geri alınmış ya da zaten yanıtlanmış olabilir.',
  invalid_privacy: 'Bu gizlilik seçimi geçerli değil.',
  premium_required: PREMIUM_REQUIRED_MESSAGE,
  monthly_limit: MONTHLY_LIMIT_MESSAGE,
};

/** Kimlik doğrulama hatalarını Türkçe metne çevirir. */
export function authErrorMessage(error: ErrorLike): string {
  if (!error) return '';
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  if (error.code === 'too_many_attempts') return tooManyAttemptsMessage(error.retryAfterMs);
  if (error.code === 'too_many_requests') return tooManyRequestsMessage(error.retryAfterMs);
  const known = error.code ? MESSAGES[error.code] : undefined;
  if (known) return known;
  // Bilinmeyen hatanın iç metni (dosya yolu, yerel hata vb.) kullanıcıya gösterilmez.
  if (__DEV__ && error.message) console.warn(error.message);
  return GENERIC_ERROR_MESSAGE;
}

/** catch bloğundaki bilinmeyen hatayı kullanıcıya gösterilecek metne çevirir. */
export function errorToMessage(e: unknown, fallback = GENERIC_ERROR_MESSAGE): string {
  if (e && typeof e === 'object') {
    const msg = authErrorMessage(e as ErrorLike);
    return msg && msg !== GENERIC_ERROR_MESSAGE ? msg : fallback;
  }
  return fallback;
}
