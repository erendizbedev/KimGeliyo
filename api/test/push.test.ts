import { generateKeyPairSync } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { harness, type Json } from './helpers';

const h = harness();
const { call, user } = h;

beforeEach(() => h.reset());
afterEach(() => vi.unstubAllGlobals());

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const FCM = JSON.stringify({ project_id: 'p', client_email: 'a@b', private_key: privateKey });

describe('telefon bildirimi kanalı', () => {
  it('her telefona kaydettiği kanalla gider; kanal göndermeyen eski uygulama sosyal-v1 ile sürer', async () => {
    const ayse = await user('ayse', 'private');
    const ali = await user('ali');
    const kaydet = async (b: Json) => expect((await call('PUT', '/me/push-token', ayse.token, { platform: 'android', ...b })).status).toBe(200);
    await kaydet({ token: 'eski' });
    await kaydet({ token: 'yeni', channel: 'sosyal-v2' });
    await kaydet({ token: 'bozuk', channel: 'Geçersiz Kanal!' });
    // Güncellenen telefon aynı anahtarı yeni kanalla yeniden kaydeder.
    await kaydet({ token: 'guncellenen' });
    await kaydet({ token: 'guncellenen', channel: 'sosyal-v2' });

    const giden: Record<string, string> = {};
    vi.stubGlobal('fetch', async (url: string, init: { body: unknown }) => {
      if (url.includes('oauth2')) return new Response(JSON.stringify({ access_token: 't' }));
      const m = JSON.parse(String(init.body)).message;
      giden[m.token] = m.android.notification.channel_id;
      return new Response('{}');
    });
    const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '2.2.2.2', Authorization: `Bearer ${ali.token}` };
    const r = await h.app.request(`/users/${ayse.id}/follow`, { method: 'POST', headers }, { DB: h.state.env.DB, FCM_SERVICE_ACCOUNT: FCM });
    expect(r.status).toBe(200);
    await vi.waitFor(() => expect(Object.keys(giden)).toHaveLength(4));
    expect(giden).toEqual({ eski: 'sosyal-v1', bozuk: 'sosyal-v1', yeni: 'sosyal-v2', guncellenen: 'sosyal-v2' });
  });
});
