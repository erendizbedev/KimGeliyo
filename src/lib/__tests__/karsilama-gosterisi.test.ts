import { describe, expect, it } from '@jest/globals';

import { ORNEK_DAVETLER, pikselEsigi, sonrakiKart, YAY_DUZENI, YUVA_GECISLERI, YUVA_SAYISI, yuvaIkonu } from '@/lib/karsilama-gosterisi';

describe('karşılama gösterisi (9.17)', () => {
  it('beş yuva, her birinin geçişi farklı; yay simetrik, kenarlar küçük', () => {
    expect(YUVA_GECISLERI).toHaveLength(YUVA_SAYISI);
    expect(new Set(YUVA_GECISLERI).size).toBe(YUVA_SAYISI);
    expect(YAY_DUZENI).toHaveLength(YUVA_SAYISI);
    expect(YAY_DUZENI[0].boyut).toBeLessThan(YAY_DUZENI[2].boyut);
    expect(YAY_DUZENI[0].aci).toBe(-YAY_DUZENI[4].aci);
  });
  it('yuvalar aynı anda farklı ikon gösterir; her yuva 12 ikonun hepsinden geçer', () => {
    for (let adim = 0; adim < 24; adim++) {
      const anlik = Array.from({ length: YUVA_SAYISI }, (_, y) => yuvaIkonu(y, adim));
      expect(new Set(anlik).size).toBe(YUVA_SAYISI);
    }
    const tur = new Set(Array.from({ length: 12 }, (_, a) => yuvaIkonu(2, a)));
    expect(tur.size).toBe(12);
    expect(yuvaIkonu(0, 12)).toBe(yuvaIkonu(0, 0));
  });
  it('piksel eşikleri 16 hücrede hepsi farklı ve 0..1 arasında', () => {
    const e = Array.from({ length: 16 }, (_, i) => pikselEsigi(i, 16));
    expect(new Set(e).size).toBe(16);
    expect(Math.min(...e)).toBe(0);
    expect(Math.max(...e)).toBeLessThan(1);
  });
  it('örnek kartlar döngüsel ilerler; hepsinde 6 kişi geliyor', () => {
    expect(sonrakiKart(0)).toBe(1);
    expect(sonrakiKart(ORNEK_DAVETLER.length - 1)).toBe(0);
    expect(ORNEK_DAVETLER.every((d) => d.gelen === 6)).toBe(true);
  });
});
