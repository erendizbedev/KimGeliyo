import { describe, expect, it } from '@jest/globals';

import { createAccountService, DEFAULT_SETTINGS, formatPremiumCodeInput, isPremiumCodeComplete } from '@/lib/account-service';
import { BASE, fakeFetch, TOKEN, type Call, type Reply } from './yardimci/sahte-sunucu';

function make(replies: Reply[] | ((call: Call) => Reply), token: string | null = TOKEN) {
  const { fetch, calls } = fakeFetch(replies);
  const svc = createAccountService({ baseUrl: BASE, fetch, getToken: async () => token, timeoutMs: 50, retryDelaysMs: [] });
  return { svc, calls };
}
const codeOf = (p: Promise<unknown>) => p.then(() => 'yok', (e: { code: string }) => e.code);

const STATS = { score: 140, invited: 5, organized: 2, kept: 4, broke: 0, declined_with_excuse: 0, declined_no_excuse: 0, organizers: 2, keep_rate: 1 };

describe('Premium ve aylık hak', () => {
  it('GET /me/entitlement, oturum anahtarıyla', async () => {
    const { svc, calls } = make([{ status: 200, body: { premium: false, source: 'none', monthly_limit: 2, used_this_month: 2, period: '2026-12', resets_at: 1798750800000 } }]);
    const e = await svc.getEntitlement();
    expect(e.quota).toMatchObject({ canCreate: false, remaining: 0, resetsAt: 1798750800000 });
    expect(calls[0]).toMatchObject({ method: 'GET', path: '/me/entitlement', auth: `Bearer ${TOKEN}` });
  });
  it('test hesabı Premium (fambo, fatih sunucuda)', async () => {
    const { svc } = make([{ status: 200, body: { premium: true, source: 'test', monthly_limit: null, used_this_month: 9 } }]);
    expect((await svc.getEntitlement()).premium).toEqual({ isPremium: true, source: 'test' });
  });
  it('anlaşılmayan cevap: server_unavailable', async () => {
    const { svc } = make([{ status: 200, body: {} }]);
    expect(await codeOf(svc.getEntitlement())).toBe('server_unavailable');
  });
});

describe('sosyal puan ve rozetler', () => {
  it('GET /me/stats', async () => {
    const { svc, calls } = make([{ status: 200, body: { stats: STATS, badges: [{ key: 'sozune-sadik' }], next_badge: { key: 'kesin-gelir' } } }]);
    const v = await svc.getMyStats();
    expect(v.stats.score).toBe(140);
    expect(v.badges.map((b) => b.name)).toEqual(['Sözüne Sadık']);
    expect(v.nextBadge?.name).toBe('Kesin Gelir');
    expect(calls[0].path).toBe('/me/stats');
  });
  it('GET /users/:id/stats; gizli profilde profile_hidden', async () => {
    const { svc, calls } = make([{ status: 200, body: { stats: STATS, badges: [], next_badge: null } }, { status: 403, body: { error: 'profile_hidden' } }]);
    expect((await svc.getUserStats('u 1')).stats.kept).toBe(4);
    expect(calls[0].path).toBe('/users/u%201/stats');
    expect(await codeOf(svc.getUserStats('u2'))).toBe('profile_hidden');
  });
  it('kişi yoksa user_not_found; bozuk cevap server_unavailable', async () => {
    const { svc } = make([{ status: 404, body: { error: 'user_not_found' } }, { status: 200, body: { badges: [] } }]);
    expect(await codeOf(svc.getUserStats('x'))).toBe('user_not_found');
    expect(await codeOf(svc.getMyStats())).toBe('server_unavailable');
  });
});

describe('ayarlar', () => {
  it('varsayılan: uygulama sesleri açık', () => {
    expect(DEFAULT_SETTINGS).toEqual({ app_sounds: true });
  });
  it('GET /me/settings; eksik değer açık sayılır', async () => {
    const { svc } = make([{ status: 200, body: { settings: { app_sounds: false } } }, { status: 200, body: { settings: {} } }]);
    expect(await svc.getSettings()).toEqual({ app_sounds: false });
    expect(await svc.getSettings()).toEqual({ app_sounds: true });
  });
  it('PATCH /me/settings yalnızca değişeni gönderir, kaydedileni döner', async () => {
    const { svc, calls } = make([{ status: 200, body: { settings: { app_sounds: false } } }]);
    expect(await svc.updateSettings({ app_sounds: false })).toEqual({ app_sounds: false });
    expect(calls[0]).toMatchObject({ method: 'PATCH', path: '/me/settings', body: { app_sounds: false } });
  });
  it('hatalar: invalid_settings, bozuk cevap, internet yok, anahtar yok', async () => {
    const { svc } = make([{ status: 400, body: { error: 'invalid_settings' } }, { status: 200, body: {} }, 'offline']);
    expect(await codeOf(svc.updateSettings({ app_sounds: true }))).toBe('invalid_settings');
    expect(await codeOf(svc.getSettings())).toBe('server_unavailable');
    expect(await codeOf(svc.getSettings())).toBe('network_error');
    const b = make([], null);
    expect(await codeOf(b.svc.getSettings())).toBe('not_signed_in');
    expect(b.calls).toHaveLength(0);
  });
});

describe('Premium kodu', () => {
  it('POST /me/premium-code, ömür boyu', async () => {
    const { svc, calls } = make([{ status: 200, body: { premium: true, source: 'code', expires_at: null } }]);
    expect(await svc.redeemPremiumCode('KG-93ZM-AAAA-E3Q7')).toEqual({ expiresAt: null });
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/me/premium-code', body: { code: 'KG-93ZM-AAAA-E3Q7' } });
  });
  it('kullanılmış kod: code_used', async () => {
    const { svc } = make([{ status: 409, body: { error: 'code_used' } }]);
    expect(await codeOf(svc.redeemPremiumCode('KG-2222-3333-4444'))).toBe('code_used');
  });
  it('yazım biçimlenir: küçük harf, boşluk, karışan harfler', () => {
    expect(formatPremiumCodeInput('kg93zm vmvm e3q7')).toBe('KG-93ZM-VMVM-E3Q7');
    expect(formatPremiumCodeInput('93zm')).toBe('KG-93ZM');
    expect(formatPremiumCodeInput('O0I1L')).toBe('');
    expect(isPremiumCodeComplete('KG-93ZM-VMVM-E3Q7')).toBe(true);
    expect(isPremiumCodeComplete('KG-93ZM-VMVM')).toBe(false);
  });
  it('kod kaynağı entitlement içinde görünür', async () => {
    const { svc } = make([{ status: 200, body: { premium: true, source: 'code', monthly_limit: null, used_this_month: 0 } }]);
    expect((await svc.getEntitlement()).premium).toEqual({ isPremium: true, source: 'code' });
  });
});
