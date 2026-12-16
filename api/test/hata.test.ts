import { beforeEach, describe, expect, it } from 'vitest';

import { HATA_MAX_BODY, HATA_PER_HOUR_PER_IP, STACK_MAX } from '../src/hata';
import { harness } from './helpers';

const h = harness();
beforeEach(() => h.reset());

type Row = Record<string, unknown>;
const rows = async () => (await h.state.env.DB.prepare('SELECT * FROM hata_kayitlari ORDER BY created_at').all<Row>()).results;

const post = (body: unknown, opts: { token?: string; ip?: string } = {}) => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'CF-Connecting-IP': opts.ip ?? '3.3.3.3' };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  return h.app.request('/hata', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) }, { DB: h.state.env.DB });
};

describe('POST /hata', () => {
  it('anonim raporu kaydeder, 204 döner, uzun alanları kırpar', async () => {
    const res = await post({
      kind: 'fatal',
      message: '  ' + 'x'.repeat(800),
      stack: 'y'.repeat(STACK_MAX + 50),
      app_version: '0.20.0',
      platform: 'android',
      os_version: '14',
      screen: '/etkinlik/1',
    });
    expect(res.status).toBe(204);
    const [r] = await rows();
    expect(r.kind).toBe('fatal');
    expect((r.message as string).length).toBe(500);
    expect((r.stack as string).length).toBe(STACK_MAX);
    expect(r.platform).toBe('android');
    expect(r.user_id).toBeNull();
  });

  it('oturum varsa kullanıcıya bağlar; geçersiz anahtar anonim kalır', async () => {
    const u = await h.user('hatali');
    expect((await post({ message: 'patladı' }, { token: u.token })).status).toBe(204);
    expect((await post({ message: 'yine' }, { token: 'a'.repeat(43) })).status).toBe(204);
    const rs = await rows();
    expect(rs.map((r) => r.user_id)).toEqual([u.id, null]);
    expect(rs[0].kind).toBe('error');
  });

  it('mesajsız ya da bilinmeyen türde 400', async () => {
    expect((await post({})).status).toBe(400);
    expect((await post('bozuk json')).status).toBe(400);
    expect((await post({ message: 'a', kind: 'uyari' })).status).toBe(400);
    expect(await rows()).toHaveLength(0);
  });

  it('büyük gövde 413', async () => {
    const res = await post({ message: 'a', stack: 'z'.repeat(HATA_MAX_BODY) });
    expect(res.status).toBe(413);
  });

  it('IP başına saatlik sınır', async () => {
    for (let i = 0; i < HATA_PER_HOUR_PER_IP; i++) expect((await post({ message: `h${i}` }, { ip: '9.9.9.9' })).status).toBe(204);
    const res = await post({ message: 'fazla' }, { ip: '9.9.9.9' });
    expect(res.status).toBe(429);
    expect((await post({ message: 'başka ip' }, { ip: '8.8.8.8' })).status).toBe(204);
  });
});
