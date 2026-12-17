import { beforeEach, describe, expect, it } from 'vitest';

import { GB_PER_DAY_PER_USER } from '../src/geri-bildirim';
import { harness } from './helpers';

const h = harness();
beforeEach(() => h.reset());

type Row = Record<string, unknown>;
const rows = async () => (await h.state.env.DB.prepare('SELECT * FROM geri_bildirimler ORDER BY created_at').all<Row>()).results;

const post = (body: unknown, token?: string) => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return h.app.request('/geri-bildirim', { method: 'POST', headers, body: JSON.stringify(body) }, { DB: h.state.env.DB });
};

describe('POST /geri-bildirim', () => {
  it('giriş yapmış kullanıcının mesajını kaydeder', async () => {
    const u = await h.user('yazan');
    const res = await post({ konu: 'fikir', mesaj: '  Doğum günü hatırlatması olsun  ', platform: 'android', app_version: '0.22.0', os_version: '14' }, u.token);
    expect(res.status).toBe(204);
    const [r] = await rows();
    expect(r).toMatchObject({ user_id: u.id, konu: 'fikir', mesaj: 'Doğum günü hatırlatması olsun', platform: 'android' });
  });

  it('oturumsuz 401, hatalı konu ya da kısa mesaj 400', async () => {
    expect((await post({ konu: 'hata', mesaj: 'uygulama kapandı' })).status).toBe(401);
    const u = await h.user('yazan');
    expect((await post({ konu: 'sikayet', mesaj: 'uygulama kapandı' }, u.token)).status).toBe(400);
    expect((await post({ konu: 'hata', mesaj: 'kısa' }, u.token)).status).toBe(400);
    expect((await post({ konu: 'hata', mesaj: 'x'.repeat(1001) }, u.token)).status).toBe(400);
    expect(await rows()).toHaveLength(0);
  });

  it('kullanıcı başına günlük sınır', async () => {
    const u = await h.user('yazan');
    for (let i = 0; i < GB_PER_DAY_PER_USER; i++) expect((await post({ konu: 'diger', mesaj: `mesaj numarası ${i}` }, u.token)).status).toBe(204);
    expect((await post({ konu: 'diger', mesaj: 'bir tane daha' }, u.token)).status).toBe(429);
  });
});
