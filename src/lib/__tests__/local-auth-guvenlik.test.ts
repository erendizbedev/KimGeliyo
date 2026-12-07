import { describe, expect, it } from '@jest/globals';

import { AuthError } from '@/lib/auth-service';
import {
  CORRUPT_BACKUP_KEY,
  createLocalAuthService,
  migrateAccounts,
  SCHEMA_VERSION,
  type KeyValueStore,
} from '@/lib/local-auth-service';
import { FREE_ATTEMPTS, lockDuration, MAX_LOCK_MS, parseAttempts, recordFailure, remainingLock } from '@/lib/login-throttle';
import { hashPassword, PBKDF2_ALGO } from '@/lib/password';

// Testler Node'da çalışır; Node tipleri projede yok, gereken kısım burada tanımlı.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const nodeCrypto = require('crypto') as {
  createHash(alg: 'sha256'): { update(s: string, enc: 'utf8'): { digest(enc: 'hex'): string } };
  randomBytes(n: number): { toString(enc: 'hex'): string };
  randomUUID(): string;
};
const { createHash, randomBytes, randomUUID } = nodeCrypto;
const sha256 = async (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      data.set(k, v);
    },
    removeItem: async (k) => {
      data.delete(k);
    },
  };
}

function makeService(store = memoryStore(), clock = { t: 1_000_000 }, extra: { removed?: string[]; failWrite?: () => boolean } = {}) {
  const wrapped: KeyValueStore = {
    getItem: store.getItem,
    removeItem: store.removeItem,
    setItem: async (k, v) => {
      if (extra.failWrite?.()) throw new Error('disk dolu');
      await store.setItem(k, v);
    },
  };
  const service = createLocalAuthService({
    store: wrapped,
    sha256,
    newId: () => randomUUID(),
    newSalt: () => randomBytes(16).toString('hex'),
    persistAvatar: async (userId, src) => `file:///docs/avatars/${userId}/${src.split('/').pop()}`,
    removeAvatar: async (uri) => {
      extra.removed?.push(uri);
    },
    now: () => clock.t,
  });
  return { service, store, clock };
}

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof AuthError ? e.code : 'other';
  }
};

const accounts = (store: { data: Map<string, string> }) =>
  JSON.parse(store.data.get('kimgeliyo.local.accounts') ?? '[]') as Record<string, unknown>[];

describe('hatalı giriş kısıtı', () => {
  it('bekleme süresi katlanarak artar, üst sınırı var', () => {
    expect(lockDuration(FREE_ATTEMPTS - 1)).toBe(0);
    expect(lockDuration(FREE_ATTEMPTS)).toBe(30_000);
    expect(lockDuration(FREE_ATTEMPTS + 1)).toBe(60_000);
    expect(lockDuration(50)).toBe(MAX_LOCK_MS);
  });

  it('bozuk kayıtları yok sayar', () => {
    expect(parseAttempts('{bozuk', 0)).toEqual({});
    expect(parseAttempts('[1,2]', 0)).toEqual({});
    expect(parseAttempts(JSON.stringify({ a: { fails: 'x' } }), 0)).toEqual({});
    const map = recordFailure({}, 'ali', 5);
    expect(remainingLock(parseAttempts(JSON.stringify(map), 5), 'ali', 5)).toBe(0);
  });

  it('5 hatalı denemeden sonra doğru şifreyi bile bekletir, süre dolunca açılır', async () => {
    const { service, clock } = makeService();
    for (let i = 0; i < FREE_ATTEMPTS; i++) expect(await code(service.signIn('fambo', 'yanlis123'))).toBe('invalid_credentials');
    const err = await service.signIn('fambo', 'admin123').catch((e: AuthError) => e);
    expect(err).toBeInstanceOf(AuthError);
    expect((err as AuthError).code).toBe('too_many_attempts');
    expect((err as AuthError).retryAfterMs).toBe(30_000);
    clock.t += 30_000;
    await expect(service.signIn('fambo', 'admin123')).resolves.toMatchObject({ username: 'fambo' });
    // Başarılı girişten sonra sayaç sıfırlanır.
    expect(await code(service.signIn('fambo', 'yanlis123'))).toBe('invalid_credentials');
  });

  it('olmayan kullanıcı adı da kısıtlanır (hesap varlığı belli olmaz)', async () => {
    const { service } = makeService();
    for (let i = 0; i < FREE_ATTEMPTS; i++) await code(service.signIn('yokboyle', 'x'));
    expect(await code(service.signIn('yokboyle', 'x'))).toBe('too_many_attempts');
    // Başka kullanıcı etkilenmez.
    await expect(service.signIn('fambo', 'admin123')).resolves.toBeTruthy();
  });

  it('çok uzun şifreyi reddeder', async () => {
    const { service } = makeService();
    expect(await code(service.signUp({ fullName: 'A', username: 'uzun', password: 'a'.repeat(129) }))).toBe('weak_password');
    expect(await code(service.signIn('fambo', 'a'.repeat(10_000)))).toBe('invalid_credentials');
  });
});

describe('şifre biçimi yükseltme', () => {
  it('yeni hesaplar PBKDF2 ile saklanır', async () => {
    const { service, store } = makeService();
    await service.signUp({ fullName: 'Ali', username: 'ali', password: 'gizlisifre1' });
    const ali = accounts(store).find((a) => a.username === 'ali');
    expect(ali).toMatchObject({ algo: PBKDF2_ALGO, iter: 10_000 });
  });

  it('eski biçimdeki hesap girişte yükseltilir ve şifre çalışmaya devam eder', async () => {
    const store = memoryStore();
    const salt = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    store.data.set('kimgeliyo.local.seeded', '1');
    store.data.set(
      'kimgeliyo.local.accounts',
      JSON.stringify([
        { id: 'u1', username: 'eski', full_name: 'Eski', avatar_url: null, salt, hash: await hashPassword('eskisifre1', salt, sha256), created_at: 'x' },
      ]),
    );
    const { service } = makeService(store);
    await expect(service.signIn('eski', 'eskisifre1')).resolves.toMatchObject({ userId: 'u1' });
    const rec = accounts(store)[0];
    expect(rec).toMatchObject({ algo: PBKDF2_ALGO });
    expect(rec.salt).not.toBe(salt);
    await expect(makeService(store).service.signIn('eski', 'eskisifre1')).resolves.toMatchObject({ userId: 'u1' });
  });
});

describe('yerel veri tutarlılığı', () => {
  it('v1 verisini taşır: geçersiz ve tekrar eden kayıtları atar, şema sürümünü yazar', async () => {
    const store = memoryStore();
    store.data.set('kimgeliyo.local.seeded', '1');
    const good = { id: 'u1', username: 'ali', full_name: 'Ali', avatar_url: null, salt: 's', hash: 'h', created_at: 'x' };
    store.data.set('kimgeliyo.local.accounts', JSON.stringify([good, { ...good, id: 'u2' }, { username: 'bozuk' }, null]));
    const { service } = makeService(store);
    expect(await service.getProfile('u1')).toMatchObject({ username: 'ali' });
    expect(await service.getProfile('u2')).toBeNull();
    expect(accounts(store)).toHaveLength(1);
    expect(store.data.get('kimgeliyo.local.schema')).toBe(String(SCHEMA_VERSION));
  });

  it('migrateAccounts güncel sürümde tekrar edeni silmez ama geçersizi atar', () => {
    const a = { id: 'u1', username: 'ali', full_name: null, avatar_url: null, salt: 's', hash: 'h', created_at: 'x' };
    expect(migrateAccounts([a, 'x', { id: '' }], SCHEMA_VERSION)).toEqual([a]);
  });

  it('bozuk hesap verisinin ham hali üzerine yazılmadan yedeklenir', async () => {
    const store = memoryStore();
    store.data.set('kimgeliyo.local.accounts', '{bozuk json');
    const { service } = makeService(store);
    await expect(service.signIn('fambo', 'admin123')).resolves.toBeTruthy();
    expect(store.data.get(CORRUPT_BACKUP_KEY)).toBe('{bozuk json');
  });

  it('aynı anda iki kayıt birbirini ezmez', async () => {
    const { service, store } = makeService();
    await Promise.all([
      service.signUp({ fullName: 'A', username: 'aaa', password: 'gizlisifre1' }),
      service.signUp({ fullName: 'B', username: 'bbb', password: 'gizlisifre1' }),
      service.signUp({ fullName: 'C', username: 'aaa', password: 'gizlisifre1' }).catch(() => null),
    ]);
    expect(accounts(store).map((a) => a.username).sort()).toEqual(['aaa', 'bbb', 'fambo']);
  });

  it('kayıt yazılamazsa yeni fotoğraf kopyası silinir', async () => {
    const removed: string[] = [];
    let fail = false;
    const { service } = makeService(memoryStore(), { t: 0 }, { removed, failWrite: () => fail });
    const s = await service.signIn('fambo', 'admin123');
    fail = true;
    expect(await code(service.setAvatar(s.userId, 'file:///cache/foto.jpg'))).toBe('other');
    expect(removed).toEqual([`file:///docs/avatars/${s.userId}/foto.jpg`]);
  });
});
