import {
  AuthError,
  type AuthService,
  type Profile,
  type ProfilePatch,
  type Session,
  type SignUpInput,
} from '@/lib/auth-service';
import {
  clearAttempts,
  parseAttempts,
  recordFailure,
  remainingLock,
  type AttemptMap,
} from '@/lib/login-throttle';
import {
  createPasswordRecord,
  needsRehash,
  PBKDF2_ALGO,
  PBKDF2_ITERATIONS,
  pbkdf2Hex,
  verifyPassword,
  type PasswordRecord,
  type Sha256Hex,
} from '@/lib/password';
import { BIO_MAX, isValidUsername, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, normalizeBio, normalizeUsername } from '@/lib/validation';
import { isValidBirthDate } from '@/lib/zodiac';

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
  /** Şimdiki zaman (ms). Testlerde sabitlenir. */
  now?: () => number;
};

type Account = Profile & PasswordRecord & { created_at: string };

const ACCOUNTS_KEY = 'kimgeliyo.local.accounts';
const SESSION_KEY = 'kimgeliyo.local.session';
const SEEDED_KEY = 'kimgeliyo.local.seeded';
const SCHEMA_KEY = 'kimgeliyo.local.schema';
const ATTEMPTS_KEY = 'kimgeliyo.local.attempts';
/** Hesap listesi okunamazsa ham hali buraya yedeklenir (veri sessizce kaybolmasın). */
export const CORRUPT_BACKUP_KEY = 'kimgeliyo.local.accounts.bozuk';
/** Yerel veri şeması sürümü. Değişince migrateAccounts'a adım eklenir. */
export const SCHEMA_VERSION = 3;

/**
 * İlk açılışta hazır gelen deneme hesabı (kullanıcı adı "fambo").
 * Şifre düz metin olarak tutulmaz; yalnızca tuz ve karması burada.
 */
export const SEED_ACCOUNT = {
  username: 'fambo',
  full_name: 'Fambo',
  salt: '41b967df8aa6f4108ddb9e0c1b2ba81c',
  algo: PBKDF2_ALGO,
  iter: 10_000,
  hash: 'dbbf9a1b3cf662db135a82459b04124f59140d4cacd7e344800942393f90a884',
  /** Örnek doğum tarihi (Aslan burcu). */
  birth_date: '1994-08-09',
} as const;

/** Hesap yokken de aynı süre harcansın diye kullanılan sahte tuz. */
const DUMMY_SALT = '00000000000000000000000000000000';

function isAccount(a: unknown): a is Account {
  if (!a || typeof a !== 'object') return false;
  const { id, salt, hash, username } = a as Account;
  return typeof id === 'string' && !!id && typeof salt === 'string' && typeof hash === 'string' && !!hash &&
    (username === null || typeof username === 'string');
}

/**
 * Eski şema sürümündeki hesap listesini güncel sürüme getirir.
 * v1 → v2: geçersiz kayıtları at, aynı kullanıcı adından yalnızca ilkini tut.
 * v2 → v3: doğum tarihi alanı; deneme hesabına (fambo) örnek doğum tarihi.
 */
export function migrateAccounts(list: unknown[], from: number): Account[] {
  let accounts = list.filter(isAccount);
  if (from < 2) {
    const seen = new Set<string>();
    accounts = accounts.filter((a) => {
      if (!a.username) return true;
      if (seen.has(a.username)) return false;
      seen.add(a.username);
      return true;
    });
  }
  if (from < 3) {
    accounts = accounts.map((a) =>
      a.username === SEED_ACCOUNT.username && a.birth_date === undefined ? { ...a, birth_date: SEED_ACCOUNT.birth_date } : a,
    );
  }
  return accounts;
}

/** Doğum tarihi girdisi: boş → null; geçersiz → hata. */
function checkBirthDate(value: string | null | undefined, now: number): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (!isValidBirthDate(value, now)) throw new AuthError('invalid_birth_date');
  return value;
}

function toProfile(a: Account): Profile {
  return {
    id: a.id,
    full_name: a.full_name,
    username: a.username,
    avatar_url: a.avatar_url,
    bio: a.bio ?? null,
    birth_date: a.birth_date ?? null,
  };
}

export function createLocalAuthService(deps: LocalAuthDeps): AuthService {
  const { store } = deps;
  const now = deps.now ?? Date.now;

  async function readAccounts(): Promise<Account[]> {
    await ensureReady();
    return readRaw();
  }

  async function readList(): Promise<unknown[]> {
    const raw = await store.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = undefined;
    }
    if (Array.isArray(parsed)) return parsed;
    // Bozuk veri: üzerine yazılmadan önce ham halini sakla.
    if (!(await store.getItem(CORRUPT_BACKUP_KEY))) await store.setItem(CORRUPT_BACKUP_KEY, raw);
    return [];
  }

  async function readRaw(): Promise<Account[]> {
    return (await readList()).filter(isAccount);
  }

  async function writeAccounts(accounts: Account[]) {
    await store.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  }

  let seeding: Promise<void> | null = null;
  function ensureReady(): Promise<void> {
    seeding ??= (async () => {
      const version = Number(await store.getItem(SCHEMA_KEY)) || 1;
      if (version < SCHEMA_VERSION) {
        const raw = await store.getItem(ACCOUNTS_KEY);
        if (raw) await writeAccounts(migrateAccounts(await readList(), version));
        await store.setItem(SCHEMA_KEY, String(SCHEMA_VERSION));
      }
      if (await store.getItem(SEEDED_KEY)) return;
      const accounts = await readRaw();
      if (!accounts.some((a) => a.username === SEED_ACCOUNT.username)) {
        accounts.push({
          id: deps.newId(),
          username: SEED_ACCOUNT.username,
          full_name: SEED_ACCOUNT.full_name,
          avatar_url: null,
          salt: SEED_ACCOUNT.salt,
          algo: SEED_ACCOUNT.algo,
          iter: SEED_ACCOUNT.iter,
          hash: SEED_ACCOUNT.hash,
          birth_date: SEED_ACCOUNT.birth_date,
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

  async function readAttempts(): Promise<AttemptMap> {
    return parseAttempts(await store.getItem(ATTEMPTS_KEY), now());
  }

  async function writeAttempts(map: AttemptMap) {
    await store.setItem(ATTEMPTS_KEY, JSON.stringify(map));
  }

  async function findById(userId: string) {
    const accounts = await readAccounts();
    const index = accounts.findIndex((a) => a.id === userId);
    if (index < 0) throw new AuthError('not_signed_in');
    return { accounts, index };
  }

  const service: AuthService = {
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
      const attempts = await readAttempts();
      const wait = remainingLock(attempts, uname, now());
      if (wait > 0) throw new AuthError('too_many_attempts', undefined, wait);
      const accounts = await readAccounts();
      const account = accounts.find((a) => a.username === uname);
      let ok = false;
      if (account && password.length <= MAX_PASSWORD_LENGTH) {
        ok = await verifyPassword(password, account, deps.sha256);
      } else {
        // Hesap yoksa da karma hesaplanır: yanıt süresi hesabın varlığını ele vermesin.
        await pbkdf2Hex(password.slice(0, MAX_PASSWORD_LENGTH), DUMMY_SALT, PBKDF2_ITERATIONS);
      }
      if (!account || !ok) {
        await writeAttempts(recordFailure(attempts, uname, now()));
        throw new AuthError('invalid_credentials');
      }
      if (uname in attempts) await writeAttempts(clearAttempts(attempts, uname));
      if (needsRehash(account)) {
        // Eski biçimdeki karmayı güncel biçime yükselt; olmazsa giriş yine geçerli.
        try {
          const upgraded = { ...account, ...(await createPasswordRecord(password, deps.newSalt())) };
          await writeAccounts(accounts.map((a) => (a.id === account.id ? upgraded : a)));
        } catch {
          // Bir sonraki girişte tekrar denenir.
        }
      }
      return startSession(account);
    },

    async signUp({ fullName, username, password, birthDate }: SignUpInput) {
      const name = fullName.trim();
      const uname = normalizeUsername(username);
      if (!name) throw new AuthError('missing_name');
      if (!isValidUsername(uname)) throw new AuthError('invalid_username');
      if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
        throw new AuthError('weak_password');
      }
      const birth_date = checkBirthDate(birthDate, now());
      const accounts = await readAccounts();
      if (accounts.some((a) => a.username === uname)) throw new AuthError('username_taken');
      const account: Account = {
        id: deps.newId(),
        username: uname,
        full_name: name,
        avatar_url: null,
        birth_date,
        ...(await createPasswordRecord(password, deps.newSalt())),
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
      if (patch.birth_date !== undefined) next.birth_date = checkBirthDate(patch.birth_date, now());
      if (patch.bio !== undefined) {
        const bio = normalizeBio(patch.bio);
        if (bio.length > BIO_MAX) throw new AuthError('bio_too_long');
        next.bio = bio || null;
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
      try {
        await writeAccounts(accounts.map((a) => (a.id === userId ? next : a)));
      } catch (e) {
        // Kayıt yazılamadıysa yeni kopya sahipsiz kalmasın.
        await deps.removeAvatar?.(uri).catch(() => {});
        throw e;
      }
      if (old.avatar_url && old.avatar_url !== uri) await deps.removeAvatar?.(old.avatar_url).catch(() => {});
      return toProfile(next);
    },
  };

  // Hesap listesini okuyup yazan işlemler sırayla çalışır: aynı anda iki yazma birbirini ezmesin.
  let queue: Promise<unknown> = Promise.resolve();
  function exclusive<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
    return (...args: A): Promise<R> => {
      const run = queue.then(() => fn(...args));
      queue = run.catch(() => {});
      return run;
    };
  }

  return {
    ...service,
    signIn: exclusive(service.signIn),
    signUp: exclusive(service.signUp),
    updateProfile: exclusive(service.updateProfile),
    setAvatar: exclusive(service.setAvatar),
  };
}
