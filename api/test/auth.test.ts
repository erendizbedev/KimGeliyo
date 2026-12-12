import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../src/index';
import { SESSION_TTL_MS, USER_FREE_FAILS } from '../src/auth';
import { createTestDb } from './d1';

let clock = Date.UTC(2026, 11, 11, 12);
let env: ReturnType<typeof createTestDb>;
const app = createApp(() => clock);

type Json = Record<string, any>;

async function call(method: string, path: string, body?: unknown, token?: string, ip = '1.1.1.1') {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await app.request(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }, { DB: env.DB });
  return { status: res.status, json: (await res.json()) as Json };
}

const signup = (over: Json = {}, ip?: string) =>
  call('POST', '/auth/signup', { fullName: 'Ayşe Yılmaz', username: 'ayse', password: 'gizli-sifre1', birthDate: '1995-04-12', ...over }, undefined, ip);

beforeEach(() => {
  clock = Date.UTC(2026, 11, 11, 12);
  env = createTestDb();
});

describe('üye olma', () => {
  it('hesap açar, anahtar ve profil döner', async () => {
    const r = await signup({ username: '  AYSE ' });
    expect(r.status).toBe(201);
    expect(typeof r.json.token).toBe('string');
    expect(r.json.user).toMatchObject({ full_name: 'Ayşe Yılmaz', username: 'ayse', birth_date: '1995-04-12', bio: null, avatar_url: null });
  });

  it('şifreyi düz metin saklamaz', async () => {
    await signup();
    const row = env.raw.prepare('SELECT password_hash FROM users').get() as { password_hash: string };
    expect(row.password_hash).toMatch(/^pbkdf2-sha256\$\d+\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
    expect(row.password_hash).not.toContain('gizli-sifre1');
  });

  it('aynı kullanıcı adını reddeder (büyük/küçük harf fark etmez)', async () => {
    await signup();
    expect((await signup({ username: 'Ayse' })).json.error).toBe('username_taken');
  });

  it('geçersiz alanları reddeder', async () => {
    expect((await signup({ fullName: '  ' })).json.error).toBe('missing_name');
    expect((await signup({ username: 'a!' })).json.error).toBe('invalid_username');
    expect((await signup({ password: 'kisa' })).json.error).toBe('weak_password');
    expect((await signup({ birthDate: '2030-01-01' })).json.error).toBe('invalid_birth_date');
    expect((await signup({ birthDate: '2001-02-30' })).json.error).toBe('invalid_birth_date');
    expect((await signup({ bio: 'x'.repeat(151) })).json.error).toBe('bio_too_long');
  });

  it('doğum tarihi isteğe bağlı', async () => {
    const r = await signup({ birthDate: null });
    expect(r.status).toBe(201);
    expect(r.json.user.birth_date).toBeNull();
  });

  it('telefondaki eski hesabın kimliğini korur', async () => {
    const legacyId = '3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b';
    expect((await signup({ legacyId })).json.user.id).toBe(legacyId);
    // Aynı kimlik ikinci kez kullanılamaz: yenisi üretilir.
    expect((await signup({ username: 'mehmet', legacyId })).json.user.id).not.toBe(legacyId);
  });

  it('bir IP saatte en çok 10 hesap açar', async () => {
    for (let i = 0; i < 10; i++) expect((await signup({ username: `kisi${i}` }, '9.9.9.9')).status).toBe(201);
    const r = await signup({ username: 'kisi10' }, '9.9.9.9');
    expect(r.status).toBe(429);
    expect(r.json.error).toBe('too_many_attempts');
    clock += 60 * 60_000;
    expect((await signup({ username: 'kisi10' }, '9.9.9.9')).status).toBe(201);
  });
});

describe('giriş', () => {
  beforeEach(async () => {
    await signup();
  });

  it('doğru şifreyle giriş yapar', async () => {
    const r = await call('POST', '/auth/signin', { username: 'AYSE', password: 'gizli-sifre1' });
    expect(r.status).toBe(200);
    expect(r.json.user.username).toBe('ayse');
    expect(typeof r.json.token).toBe('string');
  });

  it('yanlış şifre ve olmayan kullanıcı aynı hatayı verir', async () => {
    expect((await call('POST', '/auth/signin', { username: 'ayse', password: 'yanlis-sifre' })).json.error).toBe('invalid_credentials');
    expect((await call('POST', '/auth/signin', { username: 'yok', password: 'gizli-sifre1' })).json.error).toBe('invalid_credentials');
  });

  it('5 hatadan sonra bekletir, süre bitince açılır', async () => {
    for (let i = 0; i < USER_FREE_FAILS; i++) await call('POST', '/auth/signin', { username: 'ayse', password: 'yanlis-sifre' });
    const r = await call('POST', '/auth/signin', { username: 'ayse', password: 'gizli-sifre1' });
    expect(r.status).toBe(429);
    expect(r.json.retryAfterMs).toBeGreaterThan(0);
    clock += r.json.retryAfterMs;
    expect((await call('POST', '/auth/signin', { username: 'ayse', password: 'gizli-sifre1' })).status).toBe(200);
  });
});

describe('oturum ve profil', () => {
  it('anahtarla profili okur, günceller, çıkışta anahtar geçersizleşir', async () => {
    const { token } = (await signup()).json;
    expect((await call('GET', '/auth/me', undefined, token)).json.user.username).toBe('ayse');

    const p = await call('PATCH', '/auth/me', { full_name: 'Ayşe Y.', bio: 'Merhaba\n\n\n\ndünya', birth_date: null }, token);
    expect(p.json.user).toMatchObject({ full_name: 'Ayşe Y.', bio: 'Merhaba\n\ndünya', birth_date: null });
    expect((await call('GET', '/auth/me', undefined, token)).json.user.full_name).toBe('Ayşe Y.');

    expect((await call('POST', '/auth/signout', undefined, token)).json.ok).toBe(true);
    expect((await call('GET', '/auth/me', undefined, token)).status).toBe(401);
  });

  it('kullanıcı adı değişikliğinde çakışmayı yakalar', async () => {
    await signup({ username: 'mehmet' });
    const { token } = (await signup()).json;
    expect((await call('PATCH', '/auth/me', { username: 'Mehmet' }, token)).json.error).toBe('username_taken');
    expect((await call('PATCH', '/auth/me', { username: 'ayse.y' }, token)).json.user.username).toBe('ayse.y');
  });

  it('Premium test adlarına sonradan geçilemez; kendi adı olan değiştirebilir, kayıt serbest', async () => {
    const { token } = (await signup()).json;
    for (const name of ['fatih', 'FAMBO', ' Fatih ']) {
      const r = await call('PATCH', '/auth/me', { username: name }, token);
      expect(r.status, name).toBe(409);
      expect(r.json.error).toBe('username_taken');
    }
    expect((await call('GET', '/auth/me', undefined, token)).json.user.username).toBe('ayse');

    const owner = await signup({ username: 'Fambo' }, '1.1.1.2');
    expect(owner.status).toBe(201);
    const same = await call('PATCH', '/auth/me', { username: 'FAMBO', full_name: 'Fambo' }, owner.json.token);
    expect(same.status).toBe(200);
    expect(same.json.user.username).toBe('fambo');
  });

  it('anahtarın kendisi veritabanında saklanmaz', async () => {
    const { token } = (await signup()).json;
    const row = env.raw.prepare('SELECT id FROM sessions').get() as { id: string };
    expect(row.id).not.toBe(token);
  });

  it('süresi dolan anahtar geçmez', async () => {
    const { token } = (await signup()).json;
    clock += SESSION_TTL_MS + 1;
    expect((await call('GET', '/auth/me', undefined, token)).status).toBe(401);
  });

  it('anahtarsız ya da bozuk anahtarla 401', async () => {
    expect((await call('GET', '/auth/me')).status).toBe(401);
    expect((await call('GET', '/auth/me', undefined, 'bozuk-anahtar-bozuk-anahtar')).status).toBe(401);
  });
});
