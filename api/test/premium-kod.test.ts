import { beforeEach, describe, expect, it } from 'vitest';

// @ts-expect-error: .mjs betiği (tür bildirimi yok)
import { buildBatch, hashOf } from '../scripts/kod-uret.mjs';
import { DAY_MS, hashCode, normalizeCode } from '../src/premium-kod';
import { harness } from './helpers';

const h = harness();
const { call, user } = h;
beforeEach(() => h.reset());

function load(sql: string) {
  (h.state.env as any).raw.exec(sql);
}

describe('Premium kodu', () => {
  it('betik ve sunucu aynı özeti üretir; yazım farkları kabul edilir', async () => {
    const { codes } = buildBatch({ count: 3, days: null, batch: 't' });
    for (const c of codes as string[]) {
      expect(c).toMatch(/^KG-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
      expect(await hashCode(normalizeCode(c)!)).toBe(hashOf(c));
      expect(normalizeCode(` ${c.toLowerCase().replace(/-/g, ' ')} `)).toBe(normalizeCode(c));
    }
    expect(normalizeCode('KG-0000-1111-OOOO')).toBeNull();
  });

  it('ömür boyu kod tek kez kullanılır ve hesabı Premium yapar', async () => {
    const { codes, sql } = buildBatch({ count: 1, days: null, batch: 'ilk', now: h.state.clock });
    load(sql);
    const a = await user('ayse');
    const b = await user('ali');
    expect((await call('GET', '/me/entitlement', a.token)).json.premium).toBe(false);
    const r = await call('POST', '/me/premium-code', a.token, { code: codes[0].toLowerCase() });
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ premium: true, source: 'code', expires_at: null });
    const e = (await call('GET', '/me/entitlement', a.token)).json;
    expect(e).toMatchObject({ premium: true, source: 'code', monthly_limit: null });
    expect((await call('POST', '/me/premium-code', b.token, { code: codes[0] })).json.error).toBe('code_used');
    expect((await call('POST', '/me/premium-code', a.token, { code: codes[0] })).status).toBe(409);
  });

  it('süreli kod mevcut süreye eklenir, süre dolunca biter', async () => {
    const { codes, sql } = buildBatch({ count: 2, days: 30, batch: 'ay', now: h.state.clock });
    load(sql);
    const a = await user('ayse');
    const t0 = h.state.clock;
    expect((await call('POST', '/me/premium-code', a.token, { code: codes[0] })).json.expires_at).toBe(t0 + 30 * DAY_MS);
    expect((await call('POST', '/me/premium-code', a.token, { code: codes[1] })).json.expires_at).toBe(t0 + 60 * DAY_MS);
    h.state.clock = t0 + 61 * DAY_MS;
    expect((await call('GET', '/me/entitlement', a.token)).json.premium).toBe(false);
  });

  it('yanlış kod 400, saatte 5 denemeden sonra 429', async () => {
    const a = await user('ayse');
    for (let i = 0; i < 5; i++) {
      const r = await call('POST', '/me/premium-code', a.token, { code: 'KG-2222-3333-4444' });
      expect(r).toMatchObject({ status: 400, json: { error: 'invalid_code' } });
    }
    expect((await call('POST', '/me/premium-code', a.token, { code: 'x' })).status).toBe(429);
    expect((await call('POST', '/me/premium-code', undefined, { code: 'x' })).status).toBe(401);
  });
});
