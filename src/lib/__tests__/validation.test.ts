import { describe, expect, it } from '@jest/globals';

import { digitsOnly, isValidEmail, isValidUsername, normalizeEmail, normalizeUsername } from '@/lib/validation';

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
