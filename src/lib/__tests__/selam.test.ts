import { describe, expect, it } from '@jest/globals';

import { selamSozu, selamYazisi } from '@/lib/selam';

describe('selamSozu (9.14)', () => {
  it('saat aralıklarının sınırları', () => {
    expect(selamSozu(6)).toBe('Günaydın');
    expect(selamSozu(11)).toBe('Günaydın');
    expect(selamSozu(12)).toBe('İyi günler');
    expect(selamSozu(17)).toBe('İyi günler');
    expect(selamSozu(18)).toBe('İyi akşamlar');
    expect(selamSozu(22)).toBe('İyi akşamlar');
    expect(selamSozu(23)).toBe('İyi geceler');
    expect(selamSozu(0)).toBe('İyi geceler');
    expect(selamSozu(5)).toBe('İyi geceler');
  });
});

describe('selamYazisi', () => {
  it('yerel saate göre ad ile birleşir', () => {
    expect(selamYazisi('Fambo', new Date(2026, 11, 19, 7, 30))).toBe('Günaydın Fambo');
    expect(selamYazisi('Fambo', new Date(2026, 11, 19, 23, 59))).toBe('İyi geceler Fambo');
    expect(selamYazisi('  ', new Date(2026, 11, 19, 13, 0))).toBe('İyi günler');
    expect(selamYazisi(null, new Date(2026, 11, 19, 19, 0).getTime())).toBe('İyi akşamlar');
  });
});
