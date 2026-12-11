import { describe, expect, it } from '@jest/globals';

import { digitsOnly, isValidEmail, isValidUsername, normalizeEmail, normalizeUsername, validateSignUp } from '@/lib/validation';

describe('kullanıcı adı', () => {
  it.each(['fambo', 'ali_veli', 'a.b', 'abc123', 'x'.repeat(20)])('%s geçerli', (u) => {
    expect(isValidUsername(u)).toBe(true);
  });
  it.each(['ab', 'x'.repeat(21), 'ali veli', 'çağrı', 'ali-veli', ''])('%s geçersiz', (u) => {
    expect(isValidUsername(u)).toBe(false);
  });
  it('boşlukları ve büyük harfleri düzeltir', () => {
    expect(normalizeUsername('  Fambo ')).toBe('fambo');
    expect(isValidUsername(' FAMBO ')).toBe(true);
  });
});

describe('e-posta', () => {
  it('geçerli adresleri kabul eder', () => {
    expect(isValidEmail('a@b.co')).toBe(true);
    expect(isValidEmail('  Fambo@Example.com ')).toBe(true);
  });
  it('geçersiz adresleri reddeder', () => {
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidEmail('a b@c.d')).toBe(false);
    expect(isValidEmail('a@@b.co')).toBe(false);
  });
  it('küçük harfe çevirir', () => {
    expect(normalizeEmail(' A@B.CO ')).toBe('a@b.co');
  });
});

describe('kod', () => {
  it('rakam dışını atar', () => {
    expect(digitsOnly('12 34-56')).toBe('123456');
  });
});

describe('kayıt formu', () => {
  const ok = { fullName: 'Deneme Kişi', username: 'deneme_1', password: 'deneme1234', passwordAgain: 'deneme1234' };

  it('geçerli form hata vermez', () => {
    expect(validateSignUp(ok)).toEqual({});
  });

  it('boş alanları alan alan bildirir', () => {
    expect(validateSignUp({ fullName: ' ', username: '', password: '', passwordAgain: '' })).toEqual({
      fullName: 'Adını yaz.',
      username: 'Kullanıcı adı seç.',
      password: 'Şifre en az 8 karakter olmalı.',
      passwordAgain: 'Şifreni tekrar yaz.',
    });
  });

  it('kural dışı kullanıcı adı ve farklı şifre tekrarı', () => {
    const e = validateSignUp({ ...ok, username: 'a b', passwordAgain: 'baska1234' });
    expect(e.username).toMatch(/3-20 karakter/);
    expect(e.passwordAgain).toBe('Şifreler aynı değil.');
    expect(e.password).toBeUndefined();
  });

  it('çok uzun şifre reddedilir', () => {
    const uzun = 'a'.repeat(129);
    expect(validateSignUp({ ...ok, password: uzun, passwordAgain: uzun }).password).toMatch(/en fazla 128/);
  });
});
