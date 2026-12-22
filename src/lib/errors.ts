import {
  dailyInviteLimitMessage,
  monthlyLimitMessage,
  openEventCapMessage,
  PREMIUM_REQUIRED_MESSAGE,
  typeMonthLimitMessage,
} from '@/lib/entitlements';

type ErrorLike =
  | {
      message?: string;
      code?: string;
      status?: number;
      name?: string;
      retryAfterMs?: number;
      resetsAt?: number;
      limit?: number;
      reason?: string;
    }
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

/** Bekleme süresi metni: saniye, dakika ya da (bir saat ve üstü) saat olarak yukarı yuvarlanır. */
function waitText(retryAfterMs: number): string {
  const sec = Math.max(1, Math.ceil(retryAfterMs / 1000));
  if (sec >= 3600) return `${Math.ceil(sec / 3600)} saat`;
  return sec >= 60 ? `${Math.ceil(sec / 60)} dakika` : `${sec} saniye`;
}

/** "Çok fazla deneme" metni. */
export function tooManyAttemptsMessage(retryAfterMs = 0): string {
  return `Çok fazla hatalı deneme. ${waitText(retryAfterMs)} sonra tekrar dene.`;
}

/**
 * Takip isteği, kullanıcı arama gibi işlemler çok sık yapılınca (sunucu 429 too_many_attempts).
 * Aynı kişiye 24 saatte en çok 3 istek: bekleme saatlerce sürebilir.
 */
export function tooManyRequestsMessage(retryAfterMs = 0): string {
  return `Çok sık denedin. ${waitText(retryAfterMs)} sonra tekrar dene.`;
}

export const TIMEOUT_MESSAGE = 'Sunucu zamanında cevap vermedi. Biraz sonra tekrar dene.';

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Kullanıcı adı veya şifre hatalı.',
  invalid_recovery: 'Kullanıcı adı veya kurtarma kodu hatalı.',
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
  // Etkinlikler (api/API.md 7.3)
  invalid_reason: 'Bir buluşma sebebi seç.',
  invalid_starts_at: 'Tarih ve saat seç.',
  starts_at_in_past: 'Geçmiş bir saat seçilemez.',
  missing_invitees: 'En az bir kişi seç.',
  title_too_long: 'Başlık en fazla 80 karakter olabilir.',
  details_too_long: 'Detay en fazla 2000 karakter olabilir.',
  notes_too_long: 'Notlar en fazla 2000 karakter olabilir.',
  location_too_long: 'Yer adı ve adres en fazla 200 karakter olabilir.',
  invalid_invitees: 'Yalnızca takip ettiğin kişileri davet edebilirsin. Listeyi yenileyip tekrar seç.',
  too_many_invitees: 'Bir buluşmaya en fazla 200 kişi davet edilebilir.',
  invalid_invite_card: 'Bu davet kartı bu buluşma sebebine uymuyor.',
  event_not_found: 'Bu etkinlik bulunamadı. Silinmiş olabilir.',
  not_owner: 'Bunu yalnızca etkinliği kuran yapabilir.',
  not_invited: 'Bu etkinliğe davetli değilsin.',
  event_closed: 'Etkinlik kapandı; yanıt ve yoklama artık değişmez.',
  invalid_rsvp: 'Katılıyorum ya da Katılamıyorum seç.',
  invalid_excuse: 'Mazeret yazı olmalı.',
  excuse_too_long: 'Mazeret en fazla 200 karakter olabilir.',
  not_started: 'Etkinlik saati gelmeden yoklama alınamaz.',
  invalid_attended: 'Geldi ya da Gelmedi seç.',
  invalid_invitee: 'Bu kişi bu etkinliğin davetlisi değil.',
  not_going: 'Yalnızca "katılıyorum" diyenler için yoklama alınır.',
  event_not_closed: 'Yorumlar etkinlik kapandıktan sonra açılır.',
  not_participant: 'Yalnızca etkinliğe katılanlar yorum yapabilir ve tepki verebilir.',
  already_reacted: 'Tepkini zaten bıraktın. Tepki bir kez verilir, sonradan değişmez.',
  empty_comment: 'Yorum boş olamaz.',
  comment_too_long: 'Yorum en fazla 500 karakter olabilir.',
  comment_not_found: 'Bu yorum artık yok.',
  cannot_delete_comment: 'Bu yorumu yalnızca yazan ya da etkinliği kuran silebilir.',
  invalid_reaction: 'Bilinmeyen tepki.',
  invalid_parola: 'Parolayı yaz.',
  parola_too_short: 'Parola en az 4 karakter olmalı.',
  parola_too_long: 'Parola en fazla 64 karakter olabilir.',
  wrong_parola: 'Parola yanlış. Düzenleyene sor, tekrar dene.',
  no_parola: 'Bu etkinliğin parolası yok.',
  // Hesap verileri (api/API.md 6)
  invalid_image: 'Fotoğraf yüklenemedi. Başka bir fotoğraf dene.',
  invalid_settings: 'Ayar kaydedilemedi.',
  profile_hidden: 'Bu profilin ayrıntıları gizli.',
  notification_not_found: 'Bu bildirim artık yok.',
  invalid_code: 'Bu kod geçersiz ya da kullanılmış.',
  code_used: 'Bu kod geçersiz ya da kullanılmış.',
};

/** Kimlik doğrulama hatalarını Türkçe metne çevirir. */
export function authErrorMessage(error: ErrorLike): string {
  if (!error) return '';
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  if (error.code === 'too_many_attempts') return tooManyAttemptsMessage(error.retryAfterMs);
  if (error.code === 'too_many_requests') return tooManyRequestsMessage(error.retryAfterMs);
  if (error.code === 'monthly_limit_reached') return monthlyLimitMessage(error.resetsAt);
  if (error.code === 'type_month_limit_reached') return typeMonthLimitMessage(error.limit, error.reason);
  if (error.code === 'open_event_cap_reached') return openEventCapMessage(error.limit);
  if (error.code === 'daily_invite_limit_reached') return dailyInviteLimitMessage(error.limit);
  const known = error.code ? MESSAGES[error.code] : undefined;
  if (known) return known;
  // Bilinmeyen hatanın iç metni (dosya yolu, yerel hata vb.) kullanıcıya gösterilmez.
  if (__DEV__ && error.message) console.warn(error.message);
  return GENERIC_ERROR_MESSAGE;
}

/** catch bloğundaki bilinmeyen hatayı kullanıcıya gösterilecek metne çevirir. */
export function errorToMessage(e: unknown, fallback = GENERIC_ERROR_MESSAGE): string {
  // Form denetimi hatasının metni zaten Türkçe ve kullanıcıya yöneliktir.
  if (e instanceof Error && e.name === 'EventValidationError') return e.message;
  if (e && typeof e === 'object') {
    const msg = authErrorMessage(e as ErrorLike);
    return msg && msg !== GENERIC_ERROR_MESSAGE ? msg : fallback;
  }
  return fallback;
}
