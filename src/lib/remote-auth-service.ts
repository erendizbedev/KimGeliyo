import {
  AuthError,
  type Account,
  type AuthErrorCode,
  type AuthService,
  type Profile,
  type ProfilePatch,
  type ResetPasswordInput,
  type SignUpInput,
} from '@/lib/auth-service';
import type { ProfilePrivacy } from '@/lib/follow-service';
import { normalizeCity, parseFavoriler } from '@/lib/profil-ekleri';
import { TOKEN_KEY, type KeyValueStore } from '@/lib/session-store';
import { normalizeUsername } from '@/lib/validation';

/**
 * Sunucuya bağlı hesap servisi: üye olma, giriş, oturum, profil ve profil fotoğrafı Kim Geliyo?
 * sunucusunda (api.kimgeliyo.com, api/API.md 3 ve 6.1). Telefonda YALNIZCA oturum anahtarı durur;
 * profil her açılışta sunucudan okunur, telefona kopyalanmaz.
 */
export type RemoteAuthDeps = {
  baseUrl: string;
  store: KeyValueStore;
  fetch: typeof fetch;
  timeoutMs?: number;
};

const KNOWN_CODES: readonly AuthErrorCode[] = [
  'invalid_credentials',
  'username_taken',
  'invalid_username',
  'weak_password',
  'missing_name',
  'not_signed_in',
  'too_many_attempts',
  'invalid_birth_date',
  'bio_too_long',
  'invalid_privacy',
  'invalid_image',
  'invalid_recovery',
  'invalid_city',
  'invalid_favorite_reasons',
];

const PRIVACIES: readonly string[] = ['public', 'followers', 'private'];

/** Sunucunun Profile nesnesi → uygulamadaki Profile; bozuksa null. */
export function parseProfile(u: unknown): Profile | null {
  if (!u || typeof u !== 'object') return null;
  const r = u as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id) return null;
  const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
  return {
    id: r.id,
    full_name: str(r.full_name),
    username: str(r.username),
    avatar_url: str(r.avatar_url),
    bio: str(r.bio),
    birth_date: str(r.birth_date),
    // Yeni alanlar yalnızca sunucu gönderiyorsa eklenir (eski sunucuda özellik gizli kalır).
    ...('city' in r ? { city: str(r.city) } : {}),
    ...('favorite_reasons' in r ? { favorite_reasons: parseFavoriler(r.favorite_reasons) } : {}),
    privacy: PRIVACIES.includes(r.privacy as string) ? (r.privacy as ProfilePrivacy) : 'public',
  };
}

export function createRemoteAuthService(deps: RemoteAuthDeps): AuthService {
  const { store } = deps;
  const base = deps.baseUrl.replace(/\/+$/, '');
  const timeoutMs = deps.timeoutMs ?? 15_000;

  async function request<T>(method: string, path: string, body?: unknown, token?: string | null): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    let res: Response;
    try {
      res = await deps.fetch(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      // İnternet yok, sunucuya ulaşılamadı ya da süre doldu.
      clearTimeout(timer);
      throw new AuthError(timedOut ? 'timeout' : 'network_error');
    }
    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      // Süre cevabın gövdesini de kapsar: bağlantı ortada donarsa ekran sonsuza dek beklemez.
      if (timedOut) throw new AuthError('timeout');
      data = null;
    } finally {
      clearTimeout(timer);
    }
    if (res.ok) return data as T;
    const { error, retryAfterMs } = (data ?? {}) as { error?: unknown; retryAfterMs?: unknown };
    let code: AuthErrorCode =
      typeof error === 'string' && (KNOWN_CODES as readonly string[]).includes(error) ? (error as AuthErrorCode) : 'server_unavailable';
    if (res.status === 401 && code === 'server_unavailable') code = 'not_signed_in';
    // Fotoğraf yükleme sınırı bir "hatalı deneme" değildir.
    if (code === 'too_many_attempts' && path === '/me/avatar') code = 'too_many_requests';
    throw new AuthError(code, undefined, typeof retryAfterMs === 'number' ? retryAfterMs : undefined);
  }

  const token = () => store.getItem(TOKEN_KEY);

  /** Oturum gerektiren istek; anahtar yoksa 'not_signed_in'. */
  async function authed<T>(method: string, path: string, body?: unknown): Promise<T> {
    const t = await token();
    if (!t) throw new AuthError('not_signed_in');
    return request<T>(method, path, body, t);
  }

  function profileFrom(res: unknown): Profile {
    const p = parseProfile(res && typeof res === 'object' ? (res as { user?: unknown }).user : null);
    if (!p) throw new AuthError('server_unavailable');
    return p;
  }

  const accountOf = (profile: Profile): Account => ({ session: { userId: profile.id, username: profile.username ?? '' }, profile });

  async function startSession(res: unknown): Promise<Account> {
    const t = res && typeof res === 'object' ? (res as { token?: unknown }).token : undefined;
    if (typeof t !== 'string' || !t) throw new AuthError('server_unavailable');
    const profile = profileFrom(res);
    await store.setItem(TOKEN_KEY, t);
    const code = recoveryCodeOf(res);
    return code ? { ...accountOf(profile), recoveryCode: code } : accountOf(profile);
  }

  function recoveryCodeOf(res: unknown): string | null {
    const c = res && typeof res === 'object' ? (res as { recovery_code?: unknown }).recovery_code : undefined;
    return typeof c === 'string' && c ? c : null;
  }

  return {
    async restoreSession() {
      const t = await token();
      if (!t) return null;
      try {
        return accountOf(profileFrom(await request('GET', '/auth/me', undefined, t)));
      } catch (e) {
        if (e instanceof AuthError && e.code === 'not_signed_in') {
          await store.removeItem(TOKEN_KEY);
          return null;
        }
        // Sunucuya ulaşılamadı: anahtar kalır, uygulama "Tekrar dene" gösterir.
        throw e;
      }
    },

    async signIn(username, password) {
      return startSession(await request('POST', '/auth/signin', { username: normalizeUsername(username), password }));
    },

    async signUp({ fullName, username, password, birthDate, city }: SignUpInput) {
      const sehir = normalizeCity(city);
      return startSession(
        await request('POST', '/auth/signup', {
          fullName: fullName.trim(),
          username: normalizeUsername(username),
          password,
          birthDate: birthDate || null,
          ...(sehir ? { city: sehir } : {}),
        }),
      );
    },

    async signInWithProvider(provider) {
      throw new AuthError('not_supported', `${provider} ile giriş henüz yok`);
    },

    async signOut() {
      const t = await token();
      await store.removeItem(TOKEN_KEY);
      // Sunucudaki oturum arkada kapanır: yavaş bağlantıda çıkış ekranı beklemez, internet yoksa da çıkılır.
      if (t) void request('POST', '/auth/signout', undefined, t).catch(() => {});
    },

    async resetPassword({ username, recoveryCode, newPassword }: ResetPasswordInput) {
      const ad = normalizeUsername(username);
      try {
        return await startSession(
          await request('POST', '/auth/reset-password', { username: ad, recovery_code: recoveryCode.trim(), new_password: newPassword }),
        );
      } catch (e) {
        if (!(e instanceof AuthError) || (e.code !== 'timeout' && e.code !== 'network_error')) throw e;
        // Cevap kaybolduysa sunucu şifreyi değiştirmiş, eski kodu geçersiz kılmış olabilir: yeni şifreyle girilir, yeni kod alınır.
        const account = await request('POST', '/auth/signin', { username: ad, password: newPassword })
          .then(startSession)
          .catch(() => null);
        if (!account) throw e;
        const kod = await authed('POST', '/auth/recovery-code')
          .then(recoveryCodeOf)
          .catch(() => null);
        return kod ? { ...account, recoveryCode: kod } : account;
      }
    },

    async newRecoveryCode() {
      const code = recoveryCodeOf(await authed('POST', '/auth/recovery-code'));
      if (!code) throw new AuthError('server_unavailable');
      return code;
    },

    async hasRecoveryCode() {
      const res = await authed<{ has_recovery_code?: unknown }>('GET', '/auth/me');
      return res?.has_recovery_code === true;
    },

    async getProfile() {
      return profileFrom(await authed('GET', '/auth/me'));
    },

    async updateProfile(patch: ProfilePatch) {
      return profileFrom(await authed('PATCH', '/auth/me', patch));
    },

    async uploadAvatar(base64Jpeg) {
      return profileFrom(await authed('PUT', '/me/avatar', { data: base64Jpeg }));
    },

    async removeAvatar() {
      return profileFrom(await authed('DELETE', '/me/avatar'));
    },
  };
}
