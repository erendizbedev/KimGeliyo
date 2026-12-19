import { describe, expect, it } from '@jest/globals';

import { IKON_SAYISI, ORNEK_DAVETLER, ornekAdlar, PIKSEL_SIRASI, YUVA_SAYISI, yuvaIkonu } from '@/lib/giris-animasyon';
import { findReason } from '@/lib/event-reasons';

describe('giriş animasyonu', () => {
  it('aynı adımda beş yuva farklı ikon gösterir', () => {
    for (let adim = 0; adim < 30; adim++) {
      const ikonlar = Array.from({ length: YUVA_SAYISI }, (_, y) => yuvaIkonu(y, adim));
      expect(new Set(ikonlar).size).toBe(YUVA_SAYISI);
      ikonlar.forEach((i) => expect(i >= 0 && i < IKON_SAYISI).toBe(true));
    }
  });

  it('her yuva zamanla 12 ikonun hepsinden geçer', () => {
    for (let y = 0; y < YUVA_SAYISI; y++) {
      const gorulen = new Set(Array.from({ length: IKON_SAYISI }, (_, adim) => yuvaIkonu(y, adim)));
      expect(gorulen.size).toBe(IKON_SAYISI);
    }
  });

  it('örnek kartlar geçerli sebep; adlar gelen sayısı kadar', () => {
    ORNEK_DAVETLER.forEach((d) => expect(findReason(d.reason)).toBeTruthy());
    expect(ornekAdlar(6)).toHaveLength(6);
    expect(ornekAdlar(6).slice(0, 4).map((a) => a[0])).toEqual(['F', 'E', 'A', 'Z']);
    expect(ornekAdlar(-1)).toEqual([]);
  });

  it('piksel sırası 16 hücrenin her birini bir kez içerir', () => {
    expect([...PIKSEL_SIRASI].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i));
  });
});
