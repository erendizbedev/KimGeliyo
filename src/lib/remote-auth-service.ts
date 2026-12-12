import {
  AuthError,
  type AuthErrorCode,
  type AuthService,
  type Profile,
  type ProfilePatch,
  type Session,
  type SignUpInput,
} from '@/lib/auth-service';
import type { KeyValueStore } from '@/lib/local-auth-service';
import { normalizeUsername } from '@/lib/validation';

/**
 * Sunucuya bağlı hesap servisi: üye olma, giriş, oturum ve profil Kim Geliyo? sunucusunda
 * (api.kimgeliyo.com) tutulur. Telefonda yalnızca oturum anahtarı, son profil (çevrimdışı
 * açılış için) ve profil fotoğrafı durur.
 *
 * Telefonda eski (yerel) hesabı olan kişi ilk girişte sunucuya taşınır: sunucu "hatalı"
 * derse aynı kullanıcı adı ve şifre telefondaki hesapta denenir; doğruysa hesap sunucuda
 * aynı kimlik, ad, doğum tarihi ve hakkında yazısıyla açılır.
 */
export type RemoteAuthDeps = {
  baseUrl: string;
  store: KeyValueStore;
  fetch: typeof fetch;
  /** Telefondaki eski hesaplar (taşıma için). Yoksa taşıma yapılmaz. */
  legacy?: AuthService;
  /** Fotoğrafı kalıcı klasöre kopyalar, yeni adresini döner. */
  persistAvatar: (userId: string, sourceUri: string) => Promise<string>;
  removeAvatar?: (uri: string) => Promise<void>;
  timeoutMs?: number;
};

/** Sunucu oturum anahtarının telefondaki yeri (people-service de buradan okur). */
export const REMOTE_TOKEN_KEY = 'kimgeliyo.remote.token';
const TOKEN_KEY = REMOTE_TOKEN_KEY;
const SESSION_KEY = 'kimgeliyo.remote.session';
const profileKey = (userId: string) => `kimgeliyo.remote.profile.${userId}`;
const avatarKey = (userId: string) => `kimgeliyo.remote.avatar.${userId}`;

/** Herkesin bildiği deneme hesabı sunucuya taşınmaz (kullanıcı adı başkasına kalmasın). */
export const DEMO_USERNAME = 'fambo';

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
];

type ServerProfile = Omit<Profile, 'bio' | 'birth_date'> & { bio: string | null; birth_date: string | null };
type AuthResponse = { token: string; user: ServerProfile };

function isProfile(u: unknown): u is ServerProfile {
  return !!u && typeof u === 'object' && typeof (u as ServerProfile).id === 'string' && !!(u as ServerProfile).id;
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
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      res = await deps.fetch(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      // İnternet yok, sunucuya ulaşılamadı ya da süre doldu: errors.ts bunu bağlantı hatası olarak gösterir.
      throw new Error('Network request failed');
    } finally {
      clearTimeout(timer);
    }
    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (res.ok) return data as T;
    const { error, retryAfterMs } = (data ?? {}) as { error?: unknown; retryAfterMs?: unknown };
    const code = typeof error === 'string' && (KNOWN_CODES as readonly string[]).includes(error) ? (error as AuthErrorCode) : 'server_unavailable';
    throw new AuthError(code, undefined, typeof retryAfterMs === 'number' ? retryAfterMs : undefined);
  }

  async function readJson<T>(key: string): Promise<T | null> {
    const raw = await store.getItem(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async function token() {
    return store.getItem(TOKEN_KEY);
  }

  /** Sunucudaki profile telefondaki fotoğrafı ekler ve son hali saklar. */
  async function remember(user: ServerProfile): Promise<Profile> {
    const avatar = await store.getItem(avatarKey(user.id));
    const profile: Profile = { ...user, avatar_url: avatar ?? user.avatar_url ?? null };
    await store.setItem(profileKey(user.id), JSON.stringify(profile));
    return profile;
  }

  async function startSession(res: AuthResponse): Promise<Session> {
    if (!res || typeof res.token !== 'string' || !isProfile(res.user)) throw new AuthError('server_unavailable');
    const session: Session = { userId: res.user.id, username: res.user.username ?? '' };
    await store.setItem(TOKEN_KEY, res.token);
    await store.setItem(SESSION_KEY, JSON.stringify(session));
    await remember(res.user);
    return session;
  }

  async function clearSession() {
    await store.removeItem(TOKEN_KEY);
    await store.removeItem(SESSION_KEY);
  }

  /** Telefondaki eski hesabı sunucuya taşır; olmazsa null. */
  async function migrateLegacy(username: string, password: string): Promise<Session | null> {
    const legacy = deps.legacy;
    if (!legacy || username === DEMO_USERNAME) return null;
    let local: Session;
    try {
      local = await legacy.signIn(username, password);
    } catch {
      return null;
    }
    try {
      const p = await legacy.getProfile(local.userId);
      const res = await request<AuthResponse>('POST', '/auth/signup', {
        fullName: p?.full_name?.trim() || username,
        username,
        password,
        birthDate: p?.birth_date ?? null,
        bio: p?.bio ?? '',
        legacyId: local.userId,
      });
      if (p?.avatar_url) await store.setItem(avatarKey(res.user.id), p.avatar_url);
      return await startSession(res);
    } catch (e) {
      // Kullanıcı adı sunucuda başkasınınsa giriş bilgisi hatalı sayılır.
      if (e instanceof AuthError && e.code === 'username_taken') return null;
      throw e;
    } finally {
      await legacy.signOut().catch(() => {});
    }
  }

  return {
    async restoreSession() {
      const t = await token();
      const session = await readJson<Session>(SESSION_KEY);
      if (!t || !session?.userId) return null;
      try {
        const res = await request<{ user: ServerProfile }>('GET', '/auth/me', undefined, t);
        if (!isProfile(res?.user)) return session;
        await remember(res.user);
        const next: Session = { userId: res.user.id, username: res.user.username ?? '' };
        if (next.username !== session.username) await store.setItem(SESSION_KEY, JSON.stringify(next));
        return next;
      } catch (e) {
        if (e instanceof AuthError && e.code === 'not_signed_in') {
          await clearSession();
          return null;
        }
        // Çevrimdışı ya da sunucuya ulaşılamıyor: telefondaki oturumla devam.
        return session;
      }
    },

    async signIn(username, password) {
      const uname = normalizeUsername(username);
      try {
        return await startSession(await request<AuthResponse>('POST', '/auth/signin', { username: uname, password }));
      } catch (e) {
        if (!(e instanceof AuthError) || e.code !== 'invalid_credentials') throw e;
        const migrated = await migrateLegacy(uname, password);
        if (migrated) return migrated;
        throw e;
      }
    },

    async signUp({ fullName, username, password, birthDate }: SignUpInput) {
      return startSession(
        await request<AuthResponse>('POST', '/auth/signup', {
          fullName: fullName.trim(),
          username: normalizeUsername(username),
          password,
          birthDate: birthDate || null,
        }),
      );
    },

    async signInWithProvider(provider) {
      throw new AuthError('not_supported', `${provider} ile giriş henüz yok`);
    },

    async signOut() {
      const t = await token();
      await clearSession();
      // Sunucudaki oturumu da kapat; internet yoksa telefondaki oturum yine kapanır.
      if (t) await request('POST', '/auth/signout', undefined, t).catch(() => {});
    },

    async getProfile(userId) {
      const cached = await readJson<Profile>(profileKey(userId));
      const session = await readJson<Session>(SESSION_KEY);
      const t = await token();
      if (!t || session?.userId !== userId) return cached;
      try {
        const res = await request<{ user: ServerProfile }>('GET', '/auth/me', undefined, t);
        return isProfile(res?.user) ? await remember(res.user) : cached;
      } catch (e) {
        if (cached) return cached;
        throw e;
      }
    },

    async updateProfile(userId, patch: ProfilePatch) {
      const t = await token();
      const session = await readJson<Session>(SESSION_KEY);
      if (!t || session?.userId !== userId) throw new AuthError('not_signed_in');
      const res = await request<{ user: ServerProfile }>('PATCH', '/auth/me', patch, t);
      if (!isProfile(res?.user)) throw new AuthError('server_unavailable');
      if (res.user.username && res.user.username !== session.username) {
        await store.setItem(SESSION_KEY, JSON.stringify({ userId, username: res.user.username }));
      }
      return remember(res.user);
    },

    async setAvatar(userId, sourceUri) {
      const uri = await deps.persistAvatar(userId, sourceUri);
      const old = await store.getItem(avatarKey(userId));
      try {
        await store.setItem(avatarKey(userId), uri);
      } catch (e) {
        await deps.removeAvatar?.(uri).catch(() => {});
        throw e;
      }
      if (old && old !== uri) await deps.removeAvatar?.(old).catch(() => {});
      const cached = await readJson<Profile>(profileKey(userId));
      const profile: Profile = { ...(cached ?? { id: userId, full_name: null, username: null, avatar_url: null }), avatar_url: uri };
      await store.setItem(profileKey(userId), JSON.stringify(profile));
      return profile;
    },
  };
}
