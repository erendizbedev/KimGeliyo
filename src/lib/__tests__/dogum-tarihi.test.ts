import { describe, expect, it } from '@jest/globals';

import { AuthError } from '@/lib/auth-service';
import { createLocalAuthService, migrateAccounts, SEED_ACCOUNT, type KeyValueStore } from '@/lib/local-auth-service';
import { zodiacFromBirthDate } from '@/lib/zodiac';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const nodeCrypto = require('crypto') as {
  createHash(alg: 'sha256'): { update(s: string, enc: 'utf8'): { digest(enc: 'hex'): string } };
  randomBytes(n: number): { toString(enc: 'hex'): string };
  randomUUID(): string;
};

const NOW = new Date(2026, 11, 7, 12, 0).getTime();

function makeService(data = new Map<string, string>()) {
  const store: KeyValueStore = {
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => void data.set(k, v),
    removeItem: async (k) => void data.delete(k),
  };
  const service = createLocalAuthService({
    store,
    sha256: async (s) => nodeCrypto.createHash('sha256').update(s, 'utf8').digest('hex'),
    newId: () => nodeCrypto.randomUUID(),
    newSalt: () => nodeCrypto.randomBytes(16).toString('hex'),
    persistAvatar: async (u, src) => `file:///${u}/${src}`,
    now: () => NOW,
  });
  return { service, data };
}

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof AuthError ? e.code : 'other';
  }
};

describe('doğum tarihi (yerel hesap)', () => {
  it('kayıtta doğum tarihi saklanır, burç hesaplanır', async () => {
    const { service } = makeService();
    const s = await service.signUp({ fullName: 'Ali', username: 'ali', password: 'gizlisifre1', birthDate: '1995-03-15' });
    const p = await service.getProfile(s.userId);
    expect(p?.birth_date).toBe('1995-03-15');
    expect(zodiacFromBirthDate(p?.birth_date)?.name).toBe('Balık');
  });

  it('doğum tarihi isteğe bağlı', async () => {
    const { service } = makeService();
    const s = await service.signUp({ fullName: 'Ali', username: 'ali', password: 'gizlisifre1' });
    expect((await service.getProfile(s.userId))?.birth_date).toBeNull();
  });

  it('gelecek ve geçersiz tarihle kayıt açılmaz', async () => {
    const { service } = makeService();
    const base = { fullName: 'Ali', username: 'ali', password: 'gizlisifre1' };
    expect(await code(service.signUp({ ...base, birthDate: '2026-12-08' }))).toBe('invalid_birth_date');
    expect(await code(service.signUp({ ...base, birthDate: '2023-02-29' }))).toBe('invalid_birth_date');
    expect(await code(service.signUp({ ...base, birthDate: '1850-01-01' }))).toBe('invalid_birth_date');
    expect(await code(service.signUp({ ...base, birthDate: 'yarın' }))).toBe('invalid_birth_date');
  });

  it('mevcut hesap profilden ekler, değiştirir ve siler', async () => {
    const { service } = makeService();
    const s = await service.signUp({ fullName: 'Ali', username: 'ali', password: 'gizlisifre1' });
    expect((await service.updateProfile(s.userId, { birth_date: '2000-08-23' })).birth_date).toBe('2000-08-23');
    expect(await code(service.updateProfile(s.userId, { birth_date: '2027-01-01' }))).toBe('invalid_birth_date');
    expect((await service.getProfile(s.userId))?.birth_date).toBe('2000-08-23');
    // Ad değişince doğum tarihi korunur.
    expect((await service.updateProfile(s.userId, { full_name: 'Ali V' })).birth_date).toBe('2000-08-23');
    expect((await service.updateProfile(s.userId, { birth_date: null })).birth_date).toBeNull();
  });

  it('yeni cihazda fambo örnek doğum tarihiyle gelir', async () => {
    const { service } = makeService();
    const s = await service.signIn('fambo', 'admin123');
    expect((await service.getProfile(s.userId))?.birth_date).toBe(SEED_ACCOUNT.birth_date);
  });

  it('eski veride (v2) fambo örnek doğum tarihi alır, diğer hesaplar boş kalır', async () => {
    const data = new Map<string, string>();
    const rec = { full_name: 'X', avatar_url: null, salt: 's', hash: 'h', created_at: 'x' };
    data.set('kimgeliyo.local.seeded', '1');
    data.set('kimgeliyo.local.schema', '2');
    data.set('kimgeliyo.local.accounts', JSON.stringify([{ ...rec, id: 'f', username: 'fambo' }, { ...rec, id: 'a', username: 'ali' }]));
    const { service } = makeService(data);
    expect((await service.getProfile('f'))?.birth_date).toBe(SEED_ACCOUNT.birth_date);
    expect((await service.getProfile('a'))?.birth_date).toBeNull();
    expect(data.get('kimgeliyo.local.schema')).toBe('3');
  });

  it('v3 taşıması fambonun sonradan sildiği tarihi geri koymaz', () => {
    const a = { id: 'f', username: 'fambo', full_name: null, avatar_url: null, salt: 's', hash: 'h', created_at: 'x', birth_date: null };
    expect(migrateAccounts([a], 2)[0].birth_date).toBeNull();
  });
});
