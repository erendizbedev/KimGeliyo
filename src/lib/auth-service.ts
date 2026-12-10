import type { Profile } from '@/lib/profile-cache';

export type { Profile } from '@/lib/profile-cache';

/** Açık oturum. İleride gerçek bir arka uç takılınca token vb. buraya eklenir. */
export type Session = {
  userId: string;
  username: string;
};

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
  | 'bio_too_long';

export class AuthError extends Error {
  readonly code: AuthErrorCode;
  /** 'too_many_attempts' için: tekrar denemeye kalan süre (ms). */
  readonly retryAfterMs?: number;
  constructor(code: AuthErrorCode, message?: string, retryAfterMs?: number) {
    super(message ?? code);
    this.name = 'AuthError';
    this.code = code;
    this.retryAfterMs = retryAfterMs;
  }
}

/** Dış kimlik sağlayıcılarıyla giriş / üye olma. */
export type SocialProvider = 'google' | 'apple';

export type SignUpInput = {
  fullName: string;
  username: string;
  password: string;
  /** "YYYY-AA-GG", isteğe bağlı. Gelecek ya da takvimde olmayan tarih reddedilir. */
  birthDate?: string | null;
};
/** birth_date: null gönderilirse doğum tarihi silinir. */
export type ProfilePatch = { full_name?: string; username?: string; bio?: string; birth_date?: string | null };

/**
 * Kimlik doğrulama arayüzü. Uygulama yalnızca bunu kullanır; şimdilik cihaz üzerinde
 * çalışan yerel uygulaması var (local-auth-service.ts). Gerçek bir arka uca geçince
 * aynı arayüzü uygulayan yeni bir sınıf yazılıp auth-backend.ts'te değiştirilir.
 */
export interface AuthService {
  /** Uygulama açılışında kayıtlı oturumu geri yükler. */
  restoreSession(): Promise<Session | null>;
  signIn(username: string, password: string): Promise<Session>;
  signUp(input: SignUpInput): Promise<Session>;
  /**
   * Google / Apple ile giriş; hesap yoksa açar. Yerel uygulamada henüz yok ('not_supported').
   * Gerçek bağlantı için Google OAuth istemci kimliği ve Apple geliştirici hesabı gerekir.
   */
  signInWithProvider(provider: SocialProvider): Promise<Session>;
  signOut(): Promise<void>;
  getProfile(userId: string): Promise<Profile | null>;
  updateProfile(userId: string, patch: ProfilePatch): Promise<Profile>;
  /** Seçilen (küçültülmüş) fotoğrafı kalıcı yere kopyalar ve profile bağlar. */
  setAvatar(userId: string, sourceUri: string): Promise<Profile>;
}
