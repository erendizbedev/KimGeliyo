import type { ProfilePrivacy } from '@/lib/follow-service';

/** Giriş yapan kişinin profili (sunucudaki Profile, api/API.md 1.4). Telefonda saklanmaz. */
export type Profile = {
  id: string;
  full_name: string | null;
  username: string | null;
  /** Sunucudaki fotoğrafın adresi (https://…/avatars/<id>?v=…); yoksa null. */
  avatar_url: string | null;
  /** Doğum tarihi "YYYY-AA-GG"; girilmemişse null. Burç bundan hesaplanır. */
  birth_date?: string | null;
  /** Kısa tanıtım yazısı (en fazla BIO_MAX karakter) */
  bio?: string | null;
  /**
   * Şehir (profilde konum rozeti); boşsa null. undefined: sunucu bu alanı henüz tanımıyor
   * (eski sunucu) → düzenleme alanı gizlenir.
   */
  city?: string | null;
  /** Sevdiği etkinlikler (en çok 3 sebep anahtarı). undefined: sunucu tanımıyor. */
  favorite_reasons?: string[];
  privacy: ProfilePrivacy;
};

/** Açık oturum (oturum anahtarı ayrıca telefonda durur, session-store.ts). */
export type Session = {
  userId: string;
  username: string;
};

/**
 * Oturum ve sunucudan gelen profil birlikte. recoveryCode: üye olma ve şifre sıfırlamada sunucunun
 * bir kez gönderdiği kurtarma kodu; yalnızca ekranda gösterilir, telefonda saklanmaz.
 */
export type Account = { session: Session; profile: Profile; recoveryCode?: string };

export type AuthErrorCode =
  | 'invalid_credentials'
  | 'username_taken'
  | 'invalid_username'
  | 'weak_password'
  | 'missing_name'
  | 'not_signed_in'
  | 'not_supported'
  | 'too_many_attempts'
  | 'invalid_birth_date'
  | 'bio_too_long'
  | 'invalid_privacy'
  | 'invalid_image'
  | 'invalid_recovery'
  | 'invalid_city'
  | 'invalid_favorite_reasons'
  | 'too_many_requests'
  | 'network_error'
  | 'timeout'
  | 'server_unavailable';

export class AuthError extends Error {
  readonly code: AuthErrorCode;
  /** 'too_many_attempts' / 'too_many_requests' için: tekrar denemeye kalan süre (ms). */
  readonly retryAfterMs?: number;
  constructor(code: AuthErrorCode, message?: string, retryAfterMs?: number) {
    super(message ?? code);
    this.name = 'AuthError';
    this.code = code;
    this.retryAfterMs = retryAfterMs;
  }
}

/** Dış kimlik sağlayıcılarıyla giriş / üye olma. */
export type SocialProvider = 'google';

export type SignUpInput = {
  fullName: string;
  username: string;
  password: string;
  /** "YYYY-AA-GG", isteğe bağlı. Gelecek ya da takvimde olmayan tarih reddedilir. */
  birthDate?: string | null;
  /** Şehir, isteğe bağlı (boşsa gönderilmez). */
  city?: string | null;
};
/** Şifremi unuttum: kullanıcı adı, kurtarma kodu ve yeni şifre. */
export type ResetPasswordInput = { username: string; recoveryCode: string; newPassword: string };

/** birth_date: null gönderilirse doğum tarihi silinir. */
export type ProfilePatch = {
  full_name?: string;
  username?: string;
  bio?: string;
  birth_date?: string | null;
  privacy?: ProfilePrivacy;
  /** null ya da boş: şehri siler. */
  city?: string | null;
  /** [] siler. */
  favorite_reasons?: string[];
};

/**
 * Hesap arayüzü: Kim Geliyo? sunucusu (remote-auth-service.ts). Telefonda yalnızca oturum
 * anahtarı kalır; profil her açılışta sunucudan okunur.
 */
export interface AuthService {
  /**
   * Açılışta oturum anahtarıyla profili sunucudan okur. Anahtar yoksa ya da sunucu reddederse
   * (401) null; sunucuya ulaşılamazsa hata atar (anahtar silinmez, "Tekrar dene").
   */
  restoreSession(): Promise<Account | null>;
  signIn(username: string, password: string): Promise<Account>;
  signUp(input: SignUpInput): Promise<Account>;
  /** Google ile giriş; henüz yok ('not_supported'). */
  signInWithProvider(provider: SocialProvider): Promise<Account>;
  signOut(): Promise<void>;
  /** Kurtarma koduyla yeni şifre: POST /auth/reset-password. Diğer oturumlar kapanır, yeni kod gelir. */
  resetPassword(input: ResetPasswordInput): Promise<Account>;
  /** Yeni kurtarma kodu (eskisi geçersiz olur): POST /auth/recovery-code. */
  newRecoveryCode(): Promise<string>;
  /** Hesabın kurtarma kodu var mı (GET /auth/me has_recovery_code). */
  hasRecoveryCode(): Promise<boolean>;
  getProfile(): Promise<Profile>;
  updateProfile(patch: ProfilePatch): Promise<Profile>;
  /** Küçültülmüş JPEG'i (base64) sunucuya yükler: PUT /me/avatar. */
  uploadAvatar(base64Jpeg: string): Promise<Profile>;
  /** Profil fotoğrafını siler: DELETE /me/avatar. */
  removeAvatar(): Promise<Profile>;
}
