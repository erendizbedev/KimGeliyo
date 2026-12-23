import { describe, expect, it } from '@jest/globals';

import { selamFor, selamMetni } from '@/lib/selamlama';

const at = (h: number, m = 0) => new Date(2026, 11, 19, h, m, 0);

describe('selamFor', () => {
  it('sınırlarda doğru selamı verir', () => {
    expect(selamFor(at(5, 59))).toBe('İyi geceler');
    expect(selamFor(at(6, 0))).toBe('Günaydın');
    expect(selamFor(at(11, 59))).toBe('Günaydın');
    expect(selamFor(at(12, 0))).toBe('İyi günler');
    expect(selamFor(at(17, 59))).toBe('İyi günler');
    expect(selamFor(at(18, 0))).toBe('İyi akşamlar');
    expect(selamFor(at(22, 59))).toBe('İyi akşamlar');
    expect(selamFor(at(23, 0))).toBe('İyi geceler');
    expect(selamFor(at(0, 0))).toBe('İyi geceler');
  });

  it('adı ekler, ad yoksa yalnızca selam', () => {
    expect(selamMetni('Ayşe', at(9))).toBe('Günaydın Ayşe');
    expect(selamMetni('  ', at(20))).toBe('İyi akşamlar');
    expect(selamMetni(null, at(14))).toBe('İyi günler');
  });
});
