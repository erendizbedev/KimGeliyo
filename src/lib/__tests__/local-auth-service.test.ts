import { describe, expect, it } from '@jest/globals';

import { AuthError } from '@/lib/auth-service';
import { createLocalAuthService, type KeyValueStore } from '@/lib/local-auth-service';

// Testler Node'da çalışır; Node tipleri projede yok, gereken kısım burada tanımlı.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const nodeCrypto = require('crypto') as {
  createHash(alg: 'sha256'): { update(s: string, enc: 'utf8'): { digest(enc: 'hex'): string } };
  randomBytes(n: number): { toString(enc: 'hex'): string };
  randomUUID(): string;
};
const { createHash, randomBytes, randomUUID } = nodeCrypto;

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

function makeService(store = memoryStore()) {
  const service = createLocalAuthService({
    store,
    sha256: async (s) => createHash('sha256').update(s, 'utf8').digest('hex'),
    newId: () => randomUUID(),
    newSalt: () => randomBytes(16).toString('hex'),
    persistAvatar: async (userId, src) => `file:///docs/avatars/${userId}/${src.split('/').pop()}`,
  });
  return { service, store };
}

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof AuthError ? e.code : 'other';
  }
};

describe('yerel hesap servisi', () => {
  it('ilk açılışta fambo / admin123 hesabı hazırdır', async () => {
    const { service } = makeService();
    const session = await service.signIn('fambo', 'admin123');
    expect(session.username).toBe('fambo');
    const profile = await service.getProfile(session.userId);
    expect(profile).toMatchObject({ username: 'fambo', full_name: 'Fambo', avatar_url: null });
  });

  it('kullanıcı adında büyük harf ve boşluk sorun olmaz', async () => {
    const { service } = makeService();
    await expect(service.signIn('  Fambo ', 'admin123')).resolves.toMatchObject({ username: 'fambo' });
  });

  it('yanlış şifre ve olmayan kullanıcıyı reddeder', async () => {
    const { service } = makeService();
    expect(await code(service.signIn('fambo', 'yanlis123'))).toBe('invalid_credentials');
    expect(await code(service.signIn('yokboyle', 'admin123'))).toBe('invalid_credentials');
  });

  it('düz şifreyi depoya yazmaz', async () => {
    const { service, store } = makeService();
    await service.signUp({ fullName: 'Ali Veli', username: 'ali', password: 'gizlisifre1' });
    const all = [...store.data.values()].join('\n');
    expect(all).not.toContain('gizlisifre1');
    expect(all).not.toContain('admin123');
  });

  it('kayıt olur, oturum kalıcıdır ve çıkışta silinir', async () => {
    const store = memoryStore();
    const a = makeService(store).service;
    const s = await a.signUp({ fullName: 'Ali Veli', username: 'Ali_V', password: 'gizlisifre1' });
    expect(s.username).toBe('ali_v');

    const b = makeService(store).service; // uygulama yeniden açıldı
    expect(await b.restoreSession()).toEqual(s);
    await b.signOut();
    expect(await b.restoreSession()).toBeNull();
    await expect(b.signIn('ali_v', 'gizlisifre1')).resolves.toEqual(s);
  });

  it('kayıtta kuralları uygular', async () => {
    const { service } = makeService();
    expect(await code(service.signUp({ fullName: 'X', username: 'fambo', password: 'gizlisifre1' }))).toBe('username_taken');
    expect(await code(service.signUp({ fullName: 'X', username: 'a', password: 'gizlisifre1' }))).toBe('invalid_username');
    expect(await code(service.signUp({ fullName: 'X', username: 'xyz', password: '1234567' }))).toBe('weak_password');
    expect(await code(service.signUp({ fullName: ' ', username: 'xyz', password: 'gizlisifre1' }))).toBe('missing_name');
  });

  it('profil düzenler, alınmış kullanıcı adını reddeder', async () => {
    const { service } = makeService();
    const s = await service.signUp({ fullName: 'Ali', username: 'ali', password: 'gizlisifre1' });
    expect(await code(service.updateProfile(s.userId, { username: 'fambo' }))).toBe('username_taken');
    const p = await service.updateProfile(s.userId, { full_name: 'Ali Veli', username: 'aliveli' });
    expect(p).toMatchObject({ full_name: 'Ali Veli', username: 'aliveli' });
    await expect(service.signIn('aliveli', 'gizlisifre1')).resolves.toMatchObject({ userId: s.userId });
  });

  it('hakkında yazısını (bio) kaydeder, uzununu reddeder', async () => {
    const { service } = makeService();
    const s = await service.signIn('fambo', 'admin123');
    expect((await service.getProfile(s.userId))?.bio).toBeNull();
    const p = await service.updateProfile(s.userId, { bio: '  Kahve sever.\n\n\n\nKonser kaçırmaz.  ' });
    expect(p.bio).toBe('Kahve sever.\n\nKonser kaçırmaz.');
    expect((await service.getProfile(s.userId))?.bio).toBe(p.bio);
    expect(await code(service.updateProfile(s.userId, { bio: 'a'.repeat(151) }))).toBe('bio_too_long');
    expect((await service.updateProfile(s.userId, { bio: '   ' })).bio).toBeNull();
  });

  it('profil fotoğrafını kaydeder', async () => {
    const { service } = makeService();
    const s = await service.signIn('fambo', 'admin123');
    const p = await service.setAvatar(s.userId, 'file:///cache/foto.jpg');
    expect(p.avatar_url).toBe(`file:///docs/avatars/${s.userId}/foto.jpg`);
    expect((await service.getProfile(s.userId))?.avatar_url).toBe(p.avatar_url);
  });

  it('fambo silinse bile tekrar eklenmez (yalnızca ilk açılışta)', async () => {
    const store = memoryStore();
    const { service } = makeService(store);
    const s = await service.signIn('fambo', 'admin123');
    await service.updateProfile(s.userId, { username: 'yeniad' });
    const again = makeService(store).service;
    expect(await code(again.signIn('fambo', 'admin123'))).toBe('invalid_credentials');
    await expect(again.signIn('yeniad', 'admin123')).resolves.toMatchObject({ userId: s.userId });
  });

  it('Google / Apple ile giriş henüz kapalıdır ve oturum açmaz', async () => {
    const { service } = makeService();
    expect(await code(service.signInWithProvider('google'))).toBe('not_supported');
    expect(await code(service.signInWithProvider('apple'))).toBe('not_supported');
    expect(await service.restoreSession()).toBeNull();
  });
});
