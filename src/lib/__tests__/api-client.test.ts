import { describe, expect, it } from '@jest/globals';

import { ApiError, createApiClient, isObj, isOfflineError } from '@/lib/api-client';
import { errorToMessage, NETWORK_ERROR_MESSAGE, TIMEOUT_MESSAGE } from '@/lib/errors';
import { BASE, fakeFetch, TOKEN, type Call, type Reply } from './yardimci/sahte-sunucu';

function make(replies: Reply[] | ((call: Call) => Reply), opts: { token?: string | null; onUnauthorized?: () => void } = {}) {
  const { fetch, calls } = fakeFetch(replies);
  const token = opts.token === undefined ? TOKEN : opts.token;
  const api = createApiClient({ baseUrl: `${BASE}///`, fetch, getToken: async () => token, onUnauthorized: opts.onUnauthorized, timeoutMs: 20 });
  return { api, calls };
}

const err = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e as ApiError);

describe('istek katmanı', () => {
  it('adres, yöntem, oturum anahtarı ve JSON gövde', async () => {
    const { api, calls } = make([{ status: 200, body: { ok: 1 } }, { status: 200, body: { ok: 2 } }]);
    expect(await api.request('PATCH', '/me/settings', { app_sounds: false })).toEqual({ ok: 1 });
    expect(calls[0]).toEqual({ method: 'PATCH', path: '/me/settings', auth: `Bearer ${TOKEN}`, contentType: 'application/json', body: { app_sounds: false } });
    await api.request('GET', '/me/stats');
    expect(calls[1]).toMatchObject({ method: 'GET', contentType: undefined, body: undefined });
  });
  it('anahtar yoksa istek atılmaz', async () => {
    const { api, calls } = make([], { token: null });
    const e = await err(api.request('GET', '/me/stats'));
    expect(e).toBeInstanceOf(ApiError);
    expect(e?.code).toBe('not_signed_in');
    expect(e?.message).toBe('Oturum bulunamadı. Tekrar giriş yap.');
    expect(calls).toHaveLength(0);
  });
  it('401: not_signed_in ve oturum düştü bildirilir (gövde ne olursa olsun)', async () => {
    let n = 0;
    const { api } = make([{ status: 401, body: { error: 'invalid_credentials' } }, { status: 401 }], { onUnauthorized: () => n++ });
    expect((await err(api.request('GET', '/x')))?.code).toBe('not_signed_in');
    expect((await err(api.request('GET', '/x')))?.code).toBe('not_signed_in');
    expect(n).toBe(2);
  });
  it('401 geldiğinde oturum değişmişse (çıkış yapıp yeniden girilmiş) yeni oturum kapatılmaz', async () => {
    let n = 0;
    let token: string | null = 'eski-anahtar-eski-anahtar';
    const { fetch } = fakeFetch(() => {
      token = 'yeni-anahtar-yeni-anahtar';
      return { status: 401 };
    });
    const api = createApiClient({ baseUrl: BASE, fetch, getToken: async () => token, onUnauthorized: () => n++ });
    expect((await err(api.request('GET', '/x')))?.code).toBe('not_signed_in');
    expect(n).toBe(0);
  });
  it('sunucunun hata kodu olduğu gibi geçer; status saklanır', async () => {
    const { api } = make([{ status: 403, body: { error: 'profile_hidden' } }]);
    const e = await err(api.request('GET', '/users/u1/stats'));
    expect(e).toMatchObject({ code: 'profile_hidden', status: 403, message: 'Bu profilin ayrıntıları gizli.' });
  });
  it('monthly_limit_reached: resets_at okunur', async () => {
    const resets = Date.parse('2026-12-31T21:00:00Z');
    const { api } = make([{ status: 403, body: { error: 'monthly_limit_reached', resets_at: resets } }]);
    const e = await err(api.request('POST', '/events', {}));
    expect(e?.resetsAt).toBe(resets);
    expect(e?.message).toContain('1 Ocak');
  });
  it('too_many_attempts → too_many_requests; bekleme gövdeden ya da Retry-After başlığından', async () => {
    const { api } = make([
      { status: 429, body: { error: 'too_many_attempts', retryAfterMs: 5000 } },
      { status: 429, body: { error: 'too_many_attempts' }, headers: { 'Retry-After': '90' } },
    ]);
    const a = await err(api.request('POST', '/events/e1/comments', {}));
    expect(a).toMatchObject({ code: 'too_many_requests', retryAfterMs: 5000 });
    const b = await err(api.request('POST', '/events/e1/comments', {}));
    expect(b?.retryAfterMs).toBe(90_000);
    expect(b?.message.length).toBeGreaterThan(10);
  });
  it('5xx, server_error, not_found, kodsuz ve bozuk cevap: server_unavailable', async () => {
    const { api } = make([
      { status: 500, body: { error: 'database_down' } },
      { status: 400, body: { error: 'server_error' } },
      { status: 404, body: { error: 'not_found' } },
      { status: 400, body: {} },
      'bad-json',
    ]);
    for (let i = 0; i < 5; i++) expect((await err(api.request('GET', '/x')))?.code).toBe('server_unavailable');
  });
  it('başarılı ama gövdesiz cevap null döner', async () => {
    const { api } = make([{ status: 200 }]);
    expect(await api.request('DELETE', '/me/avatar')).toBeNull();
  });
  it('internet yok ve zaman aşımı: Türkçe metin, "Tekrar dene" hatası sayılır', async () => {
    const { api } = make(['offline', 'hang']);
    const a = await err(api.request('GET', '/x'));
    expect(a).toMatchObject({ code: 'network_error', message: NETWORK_ERROR_MESSAGE });
    const b = await err(api.request('GET', '/x'));
    expect(b).toMatchObject({ code: 'timeout', message: TIMEOUT_MESSAGE });
    expect(isOfflineError(a)).toBe(true);
    expect(isOfflineError(b)).toBe(true);
    expect(isOfflineError(new ApiError('server_unavailable'))).toBe(true);
    expect(isOfflineError(new ApiError('event_not_found'))).toBe(false);
    expect(isOfflineError(new Error('x'))).toBe(false);
    expect(errorToMessage(a)).toBe(NETWORK_ERROR_MESSAGE);
  });
  it('isObj', () => {
    expect(isObj({})).toBe(true);
    expect(isObj([])).toBe(false);
    expect(isObj(null)).toBe(false);
    expect(isObj('x')).toBe(false);
  });
});
