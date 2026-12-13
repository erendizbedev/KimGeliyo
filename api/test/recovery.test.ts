import { beforeEach, describe, expect, it } from 'vitest';

import { USER_FREE_FAILS } from '../src/auth';
import { normalizeRecoveryCode, RECOVERY_ALPHABET } from '../src/recovery';
import { harness } from './helpers';

const h = harness();
const PW = 'gizli-sifre1';

async function signup(username = 'ayse') {
  const r = await h.call('POST', '/auth/signup', undefined, { fullName: 'Ayşe', username, password: PW });
  expect(r.status).toBe(201);
  return r.json as { token: string; recovery_code: string };
}

const reset = (username: string, recovery_code: string, new_password = 'yeni-sifre-99') =>
  h.call('POST', '/auth/reset-password', undefined, { username, recovery_code, new_password });

beforeEach(() => h.reset());

describe('kurtarma kodu', () => {
  it('üye olurken bir kez döner, yalnızca özeti saklanır', async () => {
    const { recovery_code } = await signup();
    expect(recovery_code).toMatch(/^[A-Z2-9]{5}(-[A-Z2-9]{5}){3}$/);
    for (const ch of normalizeRecoveryCode(recovery_code)) expect(RECOVERY_ALPHABET).toContain(ch);
    const row = h.state.env.raw.prepare('SELECT recovery_hash, recovery_created_at FROM users').get() as Record<string, unknown>;
    expect(row.recovery_hash).toMatch(/^sha256\$[0-9a-f]{64}$/);
    expect(String(row.recovery_hash)).not.toContain(normalizeRecoveryCode(recovery_code));
    expect(row.recovery_created_at).toBe(h.state.clock);
  });

  it('/auth/me kodun varlığını söyler; yeni kod eskisini geçersiz kılar', async () => {
    const { token, recovery_code: old } = await signup();
    expect((await h.call('GET', '/auth/me', token)).json.has_recovery_code).toBe(true);
    h.state.env.raw.prepare('UPDATE users SET recovery_hash = NULL').run();
    expect((await h.call('GET', '/auth/me', token)).json.has_recovery_code).toBe(false);

    expect((await h.call('POST', '/auth/recovery-code')).status).toBe(401);
    const r = await h.call('POST', '/auth/recovery-code', token);
    expect(r.status).toBe(200);
    expect(r.json.recovery_code).not.toBe(old);
    expect((await h.call('GET', '/auth/me', token)).json.has_recovery_code).toBe(true);
    expect((await reset('ayse', old)).json.error).toBe('invalid_recovery');
    expect((await reset('ayse', r.json.recovery_code)).status).toBe(200);
  });
});

describe('şifre sıfırlama', () => {
  it('kodla şifreyi değiştirir, tüm oturumları kapatır, yeni kod ve oturum verir', async () => {
    const { token: old1, recovery_code } = await signup();
    const old2 = (await h.call('POST', '/auth/signin', undefined, { username: 'ayse', password: PW })).json.token;

    // Küçük harf, boşluk ve tire farkı önemsiz.
    const r = await reset(' AYSE ', ` ${recovery_code.toLowerCase().replace(/-/g, ' ')} `);
    expect(r.status).toBe(200);
    expect(r.json.user.username).toBe('ayse');
    expect(r.json.recovery_code).toMatch(/^[A-Z2-9]{5}(-[A-Z2-9]{5}){3}$/);
    expect(r.json.recovery_code).not.toBe(recovery_code);

    expect((await h.call('GET', '/auth/me', old1)).status).toBe(401);
    expect((await h.call('GET', '/auth/me', old2)).status).toBe(401);
    expect((await h.call('GET', '/auth/me', r.json.token)).status).toBe(200);

    expect((await h.call('POST', '/auth/signin', undefined, { username: 'ayse', password: PW })).status).toBe(401);
    expect((await h.call('POST', '/auth/signin', undefined, { username: 'ayse', password: 'yeni-sifre-99' })).status).toBe(200);

    // Kod tek kullanımlık; yenisi çalışır.
    expect((await reset('ayse', recovery_code)).json.error).toBe('invalid_recovery');
    expect((await reset('ayse', r.json.recovery_code, 'ucuncu-sifre')).status).toBe(200);
  });

  it('olmayan kullanıcı, kodsuz hesap ve yanlış kod aynı hatayı verir', async () => {
    const { recovery_code } = await signup();
    await signup('mehmet');
    h.state.env.raw.prepare("UPDATE users SET recovery_hash = NULL WHERE username = 'mehmet'").run();
    for (const [u, code] of [
      ['yok', recovery_code],
      ['mehmet', recovery_code],
      ['ayse', 'AAAAA-AAAAA-AAAAA-AAAAA'],
      ['ayse', ''],
      ['', recovery_code],
    ]) {
      const r = await reset(u, code);
      expect(r.status).toBe(400);
      expect(r.json).toEqual({ error: 'invalid_recovery' });
    }
  });

  it('zayıf yeni şifreyi reddeder, kodu harcamaz', async () => {
    const { recovery_code } = await signup();
    expect((await reset('ayse', recovery_code, 'kisa')).json.error).toBe('weak_password');
    expect((await reset('ayse', recovery_code)).status).toBe(200);
  });

  it('kullanıcı adı başına 5 hatadan sonra bekletir', async () => {
    const { recovery_code } = await signup();
    for (let i = 0; i < USER_FREE_FAILS; i++) await reset('ayse', 'AAAAA-AAAAA-AAAAA-AAAAA');
    const r = await reset('ayse', recovery_code);
    expect(r.status).toBe(429);
    expect(r.json.error).toBe('too_many_attempts');
    h.state.clock += r.json.retryAfterMs;
    expect((await reset('ayse', recovery_code)).status).toBe(200);
  });
});
