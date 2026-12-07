import {
  AuthError,
  type AuthService,
  type Profile,
  type ProfilePatch,
  type Session,
  type SignUpInput,
} from '@/lib/auth-service';
import { hashPassword, safeEqual, type Sha256Hex } from '@/lib/password';
import { isValidUsername, MIN_PASSWORD_LENGTH, normalizeUsername } from '@/lib/validation';

/** Anahtar-değer deposu (cihazda expo-sqlite, testlerde bellek). */
export type KeyValueStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export type LocalAuthDeps = {
  store: KeyValueStore;
  sha256: Sha256Hex;
  newId: () => string;
  newSalt: () => string;
  /** Fotoğrafı kalıcı klasöre kopyalar, yeni adresini döner. */
  persistAvatar: (userId: string, sourceUri: string) => Promise<string>;
  /** Eski fotoğraf dosyasını siler (hata yutulur). */
  removeAvatar?: (uri: string) => Promise<void>;
};

type Account = Profile & { salt: string; hash: string; created_at: string };

const ACCOUNTS_KEY = 'kimgeliyo.local.accounts';
const SESSION_KEY = 'kimgeliyo.local.session';
const SEEDED_KEY = 'kimgeliyo.local.seeded';

/**
 * İlk açılışta hazır gelen deneme hesabı (kullanıcı adı "fambo").
 * Şifre düz metin olarak tutulmaz; yalnızca tuz ve karması burada.
 */
export const SEED_ACCOUNT = {
  username: 'fambo',
  full_name: 'Fambo',
  salt: '9beeb7209b37461db80c9021c8942448',
  hash: '9da79913d2457a6b50f18f152280af5de9385b74fa2faebd0f91a74d8c674e91',
} as const;

function toProfile(a: Account): Profile {
  return { id: a.id, full_name: a.full_name, username: a.username, avatar_url: a.avatar_url };
}

export function createLocalAuthService(deps: LocalAuthDeps): AuthService {
  const { store } = deps;

  async function readAccounts(): Promise<Account[]> {
    await ensureSeed();
    return readRaw();
  }

  async function readRaw(): Promise<Account[]> {
    const raw = await store.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Account[]) : [];
    } catch {
      return [];
    }
  }

  async function writeAccounts(accounts: Account[]) {
    await store.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  }

  let seeding: Promise<void> | null = null;
  function ensureSeed(): Promise<void> {
    seeding ??= (async () => {
      if (await store.getItem(SEEDED_KEY)) return;
      const accounts = await readRaw();
      if (!accounts.some((a) => a.username === SEED_ACCOUNT.username)) {
        accounts.push({
          id: deps.newId(),
          username: SEED_ACCOUNT.username,
          full_name: SEED_ACCOUNT.full_name,
          avatar_url: null,
          salt: SEED_ACCOUNT.salt,
          hash: SEED_ACCOUNT.hash,
          created_at: new Date().toISOString(),
        });
        await writeAccounts(accounts);
      }
      await store.setItem(SEEDED_KEY, '1');
    })().catch((e) => {
      seeding = null;
      throw e;
    });
    return seeding;
  }

  async function startSession(a: Account): Promise<Session> {
    const session: Session = { userId: a.id, username: a.username ?? '' };
    await store.setItem(SESSION_KEY, JSON.stringify({ userId: a.id }));
    return session;
  }

  async function findById(userId: string) {
    const accounts = await readAccounts();
    const index = accounts.findIndex((a) => a.id === userId);
    if (index < 0) throw new AuthError('not_signed_in');
    return { accounts, index };
  }

  return {
    async restoreSession() {
      const raw = await store.getItem(SESSION_KEY);
      if (!raw) return null;
      let userId: unknown;
      try {
        userId = (JSON.parse(raw) as { userId?: unknown }).userId;
      } catch {
        return null;
      }
      const account = (await readAccounts()).find((a) => a.id === userId);
      if (!account) {
        await store.removeItem(SESSION_KEY);
        return null;
      }
      return { userId: account.id, username: account.username ?? '' };
    },

    async signIn(username, password) {
      const uname = normalizeUsername(username);
      const account = (await readAccounts()).find((a) => a.username === uname);
      // Hesap yoksa da karma hesaplanır: yanıt süresi hesabın varlığını ele vermesin.
      const hash = await hashPassword(password, account?.salt ?? SEED_ACCOUNT.salt, deps.sha256);
      if (!account || !safeEqual(hash, account.hash)) throw new AuthError('invalid_credentials');
      return startSession(account);
    },

    async signUp({ fullName, username, password }: SignUpInput) {
      const name = fullName.trim();
      const uname = normalizeUsername(username);
      if (!name) throw new AuthError('missing_name');
      if (!isValidUsername(uname)) throw new AuthError('invalid_username');
      if (password.length < MIN_PASSWORD_LENGTH) throw new AuthError('weak_password');
      const accounts = await readAccounts();
      if (accounts.some((a) => a.username === uname)) throw new AuthError('username_taken');
      const salt = deps.newSalt();
      const account: Account = {
        id: deps.newId(),
        username: uname,
        full_name: name,
        avatar_url: null,
        salt,
        hash: await hashPassword(password, salt, deps.sha256),
        created_at: new Date().toISOString(),
      };
      await writeAccounts([...accounts, account]);
      return startSession(account);
    },

    async signInWithProvider(provider) {
      throw new AuthError('not_supported', `${provider} ile giriş henüz yok`);
    },

    async signOut() {
      await store.removeItem(SESSION_KEY);
    },

    async getProfile(userId) {
      const account = (await readAccounts()).find((a) => a.id === userId);
      return account ? toProfile(account) : null;
    },

    async updateProfile(userId, patch: ProfilePatch) {
      const { accounts, index } = await findById(userId);
      const next = { ...accounts[index] };
      if (patch.full_name !== undefined) {
        const name = patch.full_name.trim();
        if (!name) throw new AuthError('missing_name');
        next.full_name = name;
      }
      if (patch.username !== undefined) {
        const uname = normalizeUsername(patch.username);
        if (!isValidUsername(uname)) throw new AuthError('invalid_username');
        if (accounts.some((a) => a.id !== userId && a.username === uname)) throw new AuthError('username_taken');
        next.username = uname;
      }
      accounts[index] = next;
      await writeAccounts(accounts);
      return toProfile(next);
    },

    async setAvatar(userId, sourceUri) {
      const { index } = await findById(userId);
      const uri = await deps.persistAvatar(userId, sourceUri);
      // Kopyalama sırasında başka bir değişiklik olmuş olabilir: güncel listeyi tekrar oku.
      const accounts = await readAccounts();
      const old = accounts[index]?.id === userId ? accounts[index] : accounts.find((a) => a.id === userId);
      if (!old) throw new AuthError('not_signed_in');
      const next = { ...old, avatar_url: uri };
      await writeAccounts(accounts.map((a) => (a.id === userId ? next : a)));
      if (old.avatar_url && old.avatar_url !== uri) await deps.removeAvatar?.(old.avatar_url).catch(() => {});
      return toProfile(next);
    },
  };
}
