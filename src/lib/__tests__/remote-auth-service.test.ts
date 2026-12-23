import { describe, expect, it } from '@jest/globals';

import { AuthError } from '@/lib/auth-service';
import { authErrorMessage } from '@/lib/errors';
import { createRemoteAuthService, parseProfile } from '@/lib/remote-auth-service';
import { TOKEN_KEY } from '@/lib/session-store';
import { BASE, fakeFetch, memoryStore, TOKEN, type Call, type Reply } from './yardimci/sahte-sunucu';

const user = (over: Record<string, unknown> = {}) => ({
  id: 'u1',
  username: 'ali',
  full_name: 'Ali Veli',
  avatar_url: null,
  bio: null,
  birth_date: null,
  privacy: 'public',
  ...over,
});

function make(replies: Reply[] | ((call: Call) => Reply), token: string | null = TOKEN) {
  const { fetch, calls } = fakeFetch(replies);
  const store = memoryStore(token);
  const svc = createRemoteAuthService({ baseUrl: `${BASE}/`, store, fetch, timeoutMs: 50 });
  return { svc, calls, store };
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof AuthError) return e.code;
    throw e;
  }
  throw new Error('hata bekleniyordu');
}

describe('profil okuma', () => {
  it('sunucunun Profile nesnesi', () => {
    expect(parseProfile(user({ avatar_url: 'https://api.test/avatars/u1?v=2', bio: 'Selam', birth_date: '1995-03-15', privacy: 'followers' }))).toEqual({
      id: 'u1',
      full_name: 'Ali Veli',
      username: 'ali',
      avatar_url: 'https://api.test/avatars/u1?v=2',
      bio: 'Selam',
      birth_date: '1995-03-15',
      privacy: 'followers',
    });
  });
  it('boş metinler null, bilinmeyen gizlilik public; kimliksiz null', () => {
    expect(parseProfile(user({ full_name: '', privacy: 'x' }))).toMatchObject({ full_name: null, privacy: 'public' });
    expect(parseProfile({ username: 'x' })).toBeNull();
    expect(parseProfile(null)).toBeNull();
  });
  it('şehir ve sevdiği etkinlikler: yalnızca sunucu gönderirse (eski sunucuda alan yok)', () => {
    const eski = parseProfile(user({}))!;
    expect('city' in eski).toBe(false);
    expect('favorite_reasons' in eski).toBe(false);
    expect(parseProfile(user({ city: 'Bursa', favorite_reasons: ['kahve', 'yok', 'kahve'] }))).toMatchObject({ city: 'Bursa', favorite_reasons: ['kahve'] });
    expect(parseProfile(user({ city: null, favorite_reasons: [] }))).toMatchObject({ city: null, favorite_reasons: [] });
  });
});

describe('üye olma ve giriş', () => {
  it('üye olur: ad, küçük harfli kullanıcı adı, doğum tarihi gider; yalnızca anahtar telefonda kalır', async () => {
    const { svc, calls, store } = make([{ status: 201, body: { token: 'yeni', user: user({ birth_date: '1995-03-15' }) } }], null);
    const acc = await svc.signUp({ fullName: '  Ali Veli ', username: ' Ali ', password: 'gizlisifre1', birthDate: '1995-03-15' });
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/auth/signup', auth: undefined });
    expect(calls[0].body).toEqual({ fullName: 'Ali Veli', username: 'ali', password: 'gizlisifre1', birthDate: '1995-03-15' });
    expect(acc.session).toEqual({ userId: 'u1', username: 'ali' });
    expect(acc.profile.birth_date).toBe('1995-03-15');
    expect([...store.data.entries()]).toEqual([[TOKEN_KEY, 'yeni']]);
  });
  it('doğum tarihi isteğe bağlı: boşsa null gider', async () => {
    const { svc, calls } = make([{ status: 201, body: { token: 't', user: user() } }], null);
    await svc.signUp({ fullName: 'Ali', username: 'ali', password: 'gizlisifre1' });
    expect((calls[0].body as { birthDate: unknown }).birthDate).toBeNull();
  });
  it('giriş: anahtar saklanır', async () => {
    const { svc, calls, store } = make([{ status: 200, body: { token: 'giris', user: user() } }], null);
    await svc.signIn('Ali', 'gizlisifre1');
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/auth/signin', body: { username: 'ali', password: 'gizlisifre1' } });
    expect(store.data.get(TOKEN_KEY)).toBe('giris');
  });
  it('anahtarsız ya da profilsiz cevap: server_unavailable, anahtar yazılmaz', async () => {
    const { svc, store } = make([{ status: 200, body: { user: user() } }, { status: 200, body: { token: 't' } }], null);
    expect(await codeOf(svc.signIn('ali', 'x'))).toBe('server_unavailable');
    expect(await codeOf(svc.signIn('ali', 'x'))).toBe('server_unavailable');
    expect(store.data.size).toBe(0);
  });
  it('sunucunun hata kodları uygulamanın hatalarına çevrilir', async () => {
    const { svc } = make(
      [
        { status: 401, body: { error: 'invalid_credentials' } },
        { status: 409, body: { error: 'username_taken' } },
        { status: 400, body: { error: 'invalid_birth_date' } },
        { status: 429, body: { error: 'too_many_attempts', retryAfterMs: 30_000 } },
        { status: 400, body: { error: 'bilinmeyen' } },
      ],
      null,
    );
    expect(await codeOf(svc.signIn('ali', 'x'))).toBe('invalid_credentials');
    expect(await codeOf(svc.signUp({ fullName: 'A', username: 'ali', password: 'gizlisifre1' }))).toBe('username_taken');
    expect(await codeOf(svc.signUp({ fullName: 'A', username: 'ali', password: 'gizlisifre1', birthDate: '2030-01-01' }))).toBe('invalid_birth_date');
    const e = (await svc.signIn('ali', 'x').catch((x: unknown) => x)) as AuthError;
    expect(e.code).toBe('too_many_attempts');
    expect(e.retryAfterMs).toBe(30_000);
    expect(await codeOf(svc.signIn('ali', 'x'))).toBe('server_unavailable');
  });
  it('internet yok ve zaman aşımı', async () => {
    const { svc } = make(['offline', 'hang'], null);
    expect(await codeOf(svc.signIn('ali', 'x'))).toBe('network_error');
    expect(await codeOf(svc.signIn('ali', 'x'))).toBe('timeout');
  });
  it('sağlayıcıyla giriş yok', async () => {
    const { svc, calls } = make([], null);
    expect(await codeOf(svc.signInWithProvider('google'))).toBe('not_supported');
    expect(calls).toHaveLength(0);
  });
});

describe('oturum', () => {
  it('açılışta GET /auth/me ile profil sunucudan okunur', async () => {
    const { svc, calls } = make([{ status: 200, body: { user: user() } }]);
    const acc = await svc.restoreSession();
    expect(acc?.profile.full_name).toBe('Ali Veli');
    expect(calls[0]).toMatchObject({ method: 'GET', path: '/auth/me', auth: `Bearer ${TOKEN}` });
  });
  it('anahtar yoksa istek atılmaz, oturum yok', async () => {
    const { svc, calls } = make([], null);
    expect(await svc.restoreSession()).toBeNull();
    expect(calls).toHaveLength(0);
  });
  it('sunucu oturumu geçersiz sayarsa (401) anahtar silinir', async () => {
    const { svc, store } = make([{ status: 401, body: { error: 'not_signed_in' } }]);
    expect(await svc.restoreSession()).toBeNull();
    expect(store.data.has(TOKEN_KEY)).toBe(false);
  });
  it('internet yokken eski profil gösterilmez: hata fırlar, anahtar kalır (Tekrar dene)', async () => {
    const { svc, store } = make(['offline']);
    expect(await codeOf(svc.restoreSession())).toBe('network_error');
    expect(store.data.get(TOKEN_KEY)).toBe(TOKEN);
  });
  it('çıkış: anahtar silinir, sunucudaki oturum kapatılır; internet yoksa da çıkılır', async () => {
    const a = make([{ status: 200, body: { ok: true } }]);
    await a.svc.signOut();
    expect(a.store.data.has(TOKEN_KEY)).toBe(false);
    expect(a.calls[0]).toMatchObject({ method: 'POST', path: '/auth/signout', auth: `Bearer ${TOKEN}` });
    const b = make(['offline']);
    await b.svc.signOut();
    expect(b.store.data.has(TOKEN_KEY)).toBe(false);
  });
});

describe('profil ve fotoğraf', () => {
  it('GET ve PATCH /auth/me (snake_case)', async () => {
    const { svc, calls } = make([{ status: 200, body: { user: user() } }, { status: 200, body: { user: user({ bio: 'Merhaba', privacy: 'private' }) } }]);
    await svc.getProfile();
    const p = await svc.updateProfile({ bio: 'Merhaba', birth_date: null, privacy: 'private' });
    expect(calls[1]).toMatchObject({ method: 'PATCH', path: '/auth/me', body: { bio: 'Merhaba', birth_date: null, privacy: 'private' } });
    expect(p).toMatchObject({ bio: 'Merhaba', privacy: 'private' });
  });
  it('profil hataları: bio_too_long, invalid_privacy', async () => {
    const { svc } = make([{ status: 400, body: { error: 'bio_too_long' } }, { status: 400, body: { error: 'invalid_privacy' } }]);
    expect(await codeOf(svc.updateProfile({ bio: 'x'.repeat(200) }))).toBe('bio_too_long');
    expect(await codeOf(svc.updateProfile({ privacy: 'public' }))).toBe('invalid_privacy');
  });
  it('fotoğraf yükleme: PUT /me/avatar {data}; yeni avatar_url döner', async () => {
    const { svc, calls } = make([{ status: 200, body: { user: user({ avatar_url: 'https://api.test/avatars/u1?v=1' }) } }]);
    const p = await svc.uploadAvatar('/9j/AAAA');
    expect(calls[0]).toMatchObject({ method: 'PUT', path: '/me/avatar', body: { data: '/9j/AAAA' }, auth: `Bearer ${TOKEN}` });
    expect(p.avatar_url).toBe('https://api.test/avatars/u1?v=1');
  });
  it('fotoğraf kaldırma: DELETE /me/avatar', async () => {
    const { svc, calls } = make([{ status: 200, body: { user: user() } }]);
    expect((await svc.removeAvatar()).avatar_url).toBeNull();
    expect(calls[0]).toMatchObject({ method: 'DELETE', path: '/me/avatar', body: undefined });
  });
  it('fotoğraf hataları: invalid_image; yükleme sınırı "hatalı deneme" sayılmaz', async () => {
    const { svc } = make([
      { status: 400, body: { error: 'invalid_image' } },
      { status: 429, body: { error: 'too_many_attempts', retryAfterMs: 60_000 } },
    ]);
    const e1 = (await svc.uploadAvatar('x').catch((x: unknown) => x)) as AuthError;
    expect(e1.code).toBe('invalid_image');
    expect(authErrorMessage(e1)).toBe('Fotoğraf yüklenemedi. Başka bir fotoğraf dene.');
    expect(await codeOf(svc.uploadAvatar('x'))).toBe('too_many_requests');
  });
  it('oturum gerektiren uçlar anahtarsız istek atmaz', async () => {
    const { svc, calls } = make([], null);
    expect(await codeOf(svc.getProfile())).toBe('not_signed_in');
    expect(await codeOf(svc.uploadAvatar('x'))).toBe('not_signed_in');
    expect(await codeOf(svc.removeAvatar())).toBe('not_signed_in');
    expect(calls).toHaveLength(0);
  });
});

describe('kurtarma kodu ve şifre sıfırlama', () => {
  it('üye olunca gelen kod hesaba eklenir, telefona yazılmaz', async () => {
    const { svc, store } = make([{ status: 201, body: { token: 't', user: user(), recovery_code: 'KOD-1' } }], null);
    const acc = await svc.signUp({ fullName: 'Ali', username: 'ali', password: 'gizlisifre1' });
    expect(acc.recoveryCode).toBe('KOD-1');
    expect([...store.data.entries()]).toEqual([[TOKEN_KEY, 't']]);
  });
  it('şifre sıfırlama: doğru gövde, yeni anahtar ve yeni kod', async () => {
    const { svc, calls, store } = make([{ status: 200, body: { token: 'yeni', user: user(), recovery_code: 'KOD-2' } }], null);
    const acc = await svc.resetPassword({ username: ' Ali ', recoveryCode: ' abcde-fghjk ', newPassword: 'yenisifre12' });
    expect(calls[0]).toMatchObject({
      method: 'POST',
      path: '/auth/reset-password',
      auth: undefined,
      body: { username: 'ali', recovery_code: 'abcde-fghjk', new_password: 'yenisifre12' },
    });
    expect(acc.recoveryCode).toBe('KOD-2');
    expect(store.data.get(TOKEN_KEY)).toBe('yeni');
  });
  it('sıfırlama cevabı kaybolursa yeni şifreyle girilir ve yeni kod alınır', async () => {
    const { svc, calls, store } = make(['govde-hang', { status: 200, body: { token: 'yeni', user: user() } }, { status: 200, body: { recovery_code: 'KOD-9' } }], null);
    const acc = await svc.resetPassword({ username: 'ali', recoveryCode: 'x', newPassword: 'yenisifre12' });
    expect(calls.map((c) => c.path)).toEqual(['/auth/reset-password', '/auth/signin', '/auth/recovery-code']);
    expect(acc.recoveryCode).toBe('KOD-9');
    expect(store.data.get(TOKEN_KEY)).toBe('yeni');
    const b = make(['offline', 'offline'], null);
    expect(await codeOf(b.svc.resetPassword({ username: 'ali', recoveryCode: 'x', newPassword: 'yenisifre12' }))).toBe('network_error');
  });
  it('yanlış kod: invalid_recovery, Türkçe metin; anahtar yazılmaz', async () => {
    const { svc, store } = make([{ status: 400, body: { error: 'invalid_recovery' } }], null);
    const p = svc.resetPassword({ username: 'ali', recoveryCode: 'x', newPassword: 'yenisifre12' });
    expect(await codeOf(p)).toBe('invalid_recovery');
    expect(authErrorMessage(new AuthError('invalid_recovery'))).toBe('Kullanıcı adı veya kurtarma kodu hatalı.');
    expect(store.data.size).toBe(0);
  });
  it('yeni kod ve kodun varlığı oturumla sorulur', async () => {
    const { svc, calls } = make([
      { status: 200, body: { recovery_code: 'KOD-3' } },
      { status: 200, body: { user: user(), has_recovery_code: false } },
    ]);
    expect(await svc.newRecoveryCode()).toBe('KOD-3');
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/auth/recovery-code', auth: `Bearer ${TOKEN}` });
    expect(await svc.hasRecoveryCode()).toBe(false);
  });
});
