import { describe, expect, it } from '@jest/globals';

import { AuthError } from '@/lib/auth-service';
import { createLocalAuthService, type KeyValueStore } from '@/lib/local-auth-service';
import { createRemoteAuthService } from '@/lib/remote-auth-service';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const nodeCrypto = require('crypto') as {
  createHash(alg: 'sha256'): { update(s: string, enc: 'utf8'): { digest(enc: 'hex'): string } };
  randomBytes(n: number): { toString(enc: 'hex'): string };
  randomUUID(): string;
};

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

type User = { id: string; username: string; password: string; full_name: string; bio: string | null; birth_date: string | null };

/** Sunucunun (api/) davranışını taklit eden küçük sahte sunucu. */
function fakeServer() {
  const users: User[] = [];
  const tokens = new Map<string, string>();
  let online = true;
  let n = 0;
  const view = (u: User) => ({ id: u.id, username: u.username, full_name: u.full_name, avatar_url: null, bio: u.bio, birth_date: u.birth_date });
  const json = (status: number, body: unknown) =>
    ({ ok: status < 300, status, json: async () => body }) as unknown as Response;
  const newToken = (u: User) => {
    const t = `anahtar-${++n}-xxxxxxxxxxxxxxxxxxxx`;
    tokens.set(t, u.id);
    return t;
  };

  const fetch: typeof globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (!online) throw new TypeError('Network request failed');
    const path = url.replace('https://api.test', '');
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization?.replace('Bearer ', '');
    const me = auth ? users.find((u) => u.id === tokens.get(auth)) : undefined;
    switch (`${init?.method} ${path}`) {
      case 'POST /auth/signup': {
        if (users.some((u) => u.username === body.username)) return json(409, { error: 'username_taken' });
        if (body.password.length < 8) return json(400, { error: 'weak_password' });
        const u: User = {
          id: body.legacyId ?? `sunucu-${users.length + 1}`,
          username: body.username,
          password: body.password,
          full_name: body.fullName,
          bio: body.bio || null,
          birth_date: body.birthDate ?? null,
        };
        users.push(u);
        return json(201, { token: newToken(u), user: view(u) });
      }
      case 'POST /auth/signin': {
        const u = users.find((x) => x.username === body.username && x.password === body.password);
        return u ? json(200, { token: newToken(u), user: view(u) }) : json(401, { error: 'invalid_credentials' });
      }
      case 'GET /auth/me':
        return me ? json(200, { user: view(me) }) : json(401, { error: 'not_signed_in' });
      case 'PATCH /auth/me':
        if (!me) return json(401, { error: 'not_signed_in' });
        Object.assign(me, body);
        return json(200, { user: view(me) });
      case 'POST /auth/signout':
        if (auth) tokens.delete(auth);
        return json(200, { ok: true });
      default:
        return json(500, { error: 'server_error' });
    }
  }) as unknown as typeof globalThis.fetch;

  return {
    users,
    tokens,
    fetch,
    setOnline: (v: boolean) => {
      online = v;
    },
  };
}

function setup(store = memoryStore(), server = fakeServer()) {
  const legacy = createLocalAuthService({
    store,
    sha256: async (s) => nodeCrypto.createHash('sha256').update(s, 'utf8').digest('hex'),
    newId: () => nodeCrypto.randomUUID(),
    newSalt: () => nodeCrypto.randomBytes(16).toString('hex'),
    persistAvatar: async (userId, src) => `file:///docs/avatars/${userId}/${src.split('/').pop()}`,
  });
  const service = createRemoteAuthService({
    baseUrl: 'https://api.test/',
    store,
    fetch: server.fetch,
    legacy,
    persistAvatar: async (userId, src) => `file:///docs/avatars/${userId}/${src.split('/').pop()}`,
  });
  return { service, legacy, store, server };
}

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof AuthError ? e.code : (e as Error).message;
  }
};

describe('sunucuya bağlı hesap servisi', () => {
  it('üye olur; ad, kullanıcı adı ve doğum tarihi sunucuya gider', async () => {
    const { service, server } = setup();
    const s = await service.signUp({ fullName: ' Ayşe ', username: ' Ayse ', password: 'gizlisifre1', birthDate: '1995-04-12' });
    expect(s.username).toBe('ayse');
    expect(server.users[0]).toMatchObject({ username: 'ayse', full_name: 'Ayşe', birth_date: '1995-04-12' });
    expect(await service.getProfile(s.userId)).toMatchObject({ full_name: 'Ayşe', birth_date: '1995-04-12' });
  });

  it('sunucunun hata kodlarını uygulamanın hatalarına çevirir', async () => {
    const { service } = setup();
    await service.signUp({ fullName: 'A', username: 'ayse', password: 'gizlisifre1' });
    expect(await code(service.signUp({ fullName: 'B', username: 'ayse', password: 'gizlisifre1' }))).toBe('username_taken');
    expect(await code(service.signIn('ayse', 'yanlis-sifre'))).toBe('invalid_credentials');
  });

  it('oturum uygulama yeniden açılınca sürer, çıkışta sunucuda da kapanır', async () => {
    const store = memoryStore();
    const server = fakeServer();
    const a = setup(store, server).service;
    const s = await a.signUp({ fullName: 'Ali', username: 'ali', password: 'gizlisifre1' });
    const b = setup(store, server).service;
    expect(await b.restoreSession()).toEqual(s);
    await b.signOut();
    expect(server.tokens.size).toBe(0);
    expect(await b.restoreSession()).toBeNull();
    await expect(b.signIn('ali', 'gizlisifre1')).resolves.toEqual(s);
  });

  it('internet yokken telefondaki oturum ve profille açılır', async () => {
    const { service, server } = setup();
    const s = await service.signUp({ fullName: 'Ali', username: 'ali', password: 'gizlisifre1' });
    server.setOnline(false);
    expect(await service.restoreSession()).toEqual(s);
    expect(await service.getProfile(s.userId)).toMatchObject({ full_name: 'Ali' });
    expect(await code(service.signIn('ali', 'gizlisifre1'))).toBe('Network request failed');
  });

  it('sunucu oturumu geçersiz sayarsa telefondaki oturumu da kapatır', async () => {
    const { service, server } = setup();
    await service.signUp({ fullName: 'Ali', username: 'ali', password: 'gizlisifre1' });
    server.tokens.clear();
    expect(await service.restoreSession()).toBeNull();
  });

  it('profil değişikliği sunucuya yazılır', async () => {
    const { service, server } = setup();
    const s = await service.signUp({ fullName: 'Ali', username: 'ali', password: 'gizlisifre1' });
    const p = await service.updateProfile(s.userId, { full_name: 'Ali Veli', bio: 'Merhaba', username: 'aliveli' });
    expect(p).toMatchObject({ full_name: 'Ali Veli', bio: 'Merhaba', username: 'aliveli' });
    expect(server.users[0]).toMatchObject({ full_name: 'Ali Veli', bio: 'Merhaba', username: 'aliveli' });
    expect((await service.restoreSession())?.username).toBe('aliveli');
  });

  it('profil fotoğrafı telefonda kalır ve profile eklenir', async () => {
    const { service } = setup();
    const s = await service.signUp({ fullName: 'Ali', username: 'ali', password: 'gizlisifre1' });
    const p = await service.setAvatar(s.userId, 'file:///tmp/foto.jpg');
    expect(p.avatar_url).toBe(`file:///docs/avatars/${s.userId}/foto.jpg`);
    expect((await service.getProfile(s.userId))?.avatar_url).toBe(p.avatar_url);
  });

  it('telefondaki eski hesabı ilk girişte sunucuya taşır (kimlik ve bilgiler korunur)', async () => {
    const { service, legacy, server } = setup();
    const old = await legacy.signUp({ fullName: 'Eski Hesap', username: 'eski', password: 'gizlisifre1', birthDate: '1990-01-02' });
    await legacy.updateProfile(old.userId, { bio: 'Kahve sever' });
    await legacy.signOut();

    const s = await service.signIn('eski', 'gizlisifre1');
    expect(s).toEqual({ userId: old.userId, username: 'eski' });
    expect(server.users[0]).toMatchObject({ id: old.userId, full_name: 'Eski Hesap', birth_date: '1990-01-02', bio: 'Kahve sever' });
    // Artık doğrudan sunucudan girer.
    await service.signOut();
    await expect(service.signIn('eski', 'gizlisifre1')).resolves.toEqual(s);
    expect(server.users).toHaveLength(1);
  });

  it('eski hesap şifresi yanlışsa ya da ad sunucuda başkasınınsa taşımaz', async () => {
    const { service, legacy, server } = setup();
    await legacy.signUp({ fullName: 'Eski', username: 'eski', password: 'gizlisifre1' });
    expect(await code(service.signIn('eski', 'yanlis-sifre'))).toBe('invalid_credentials');
    server.users.push({ id: 'x', username: 'eski', password: 'baska-sifre', full_name: 'Başkası', bio: null, birth_date: null });
    expect(await code(service.signIn('eski', 'gizlisifre1'))).toBe('invalid_credentials');
  });

  it('herkesin bildiği deneme hesabını (fambo) sunucuya taşımaz', async () => {
    const { service, server } = setup();
    expect(await code(service.signIn('fambo', 'admin123'))).toBe('invalid_credentials');
    expect(server.users).toHaveLength(0);
  });

  it('bilinmeyen sunucu hatasını "sunucuya ulaşılamıyor" sayar', async () => {
    const store = memoryStore();
    const service = createRemoteAuthService({
      baseUrl: 'https://api.test',
      store,
      fetch: (async () => ({ ok: false, status: 502, json: async () => { throw new Error('html'); } })) as unknown as typeof fetch,
      persistAvatar: async (_u, src) => src,
    });
    expect(await code(service.signIn('ali', 'gizlisifre1'))).toBe('server_unavailable');
  });
});
