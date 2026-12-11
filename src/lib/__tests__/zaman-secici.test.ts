import { describe, expect, it } from '@jest/globals';

import {
  adimla,
  cetveldenDakika,
  cetvelKonumu,
  haftaBasi,
  haftaGunleri,
  haftaninAyi,
  saatYazisi,
  SON_DAKIKA,
} from '@/lib/zaman-secici';

describe('zaman-secici', () => {
  it('saati iki haneli yazar', () => {
    expect(saatYazisi(0)).toBe('00:00');
    expect(saatYazisi(20 * 60 + 5)).toBe('20:05');
  });

  it('−/+ 15 dakikalık dilimlere oturur', () => {
    expect(adimla(20 * 60, 1)).toBe(20 * 60 + 15);
    expect(adimla(20 * 60, -1)).toBe(19 * 60 + 45);
    expect(adimla(20 * 60 + 5, 1)).toBe(20 * 60 + 15);
    expect(adimla(20 * 60 + 5, -1)).toBe(20 * 60);
  });

  it('gün dışına taşmaz', () => {
    expect(adimla(0, -1)).toBe(0);
    expect(adimla(SON_DAKIKA, 1)).toBe(SON_DAKIKA);
  });

  it('cetvel konumu ve dakika birbirine döner', () => {
    expect(cetvelKonumu(20 * 60, 20)).toBe(80 * 20);
    expect(cetveldenDakika(80 * 20, 20)).toBe(20 * 60);
    expect(cetveldenDakika(80 * 20 + 9, 20)).toBe(20 * 60);
    expect(cetveldenDakika(80 * 20 + 11, 20)).toBe(20 * 60 + 15);
    expect(cetveldenDakika(-50, 20)).toBe(0);
    expect(cetveldenDakika(1e6, 20)).toBe(SON_DAKIKA);
  });

  it('hafta pazartesi başlar, ay geçişinde perşembenin ayını alır', () => {
    const cmt = new Date(2026, 11, 12);
    const p = haftaBasi(cmt);
    expect([p.getMonth(), p.getDate(), p.getDay()]).toEqual([11, 7, 1]);
    expect(haftaGunleri(p).map((d) => d.getDate())).toEqual([7, 8, 9, 10, 11, 12, 13]);
    expect(haftaBasi(new Date(2026, 11, 7)).getDate()).toBe(7);
    // 28 Ara 2026 Pzt – 3 Oca 2027 Paz: perşembe 31 Aralık
    expect(haftaninAyi(new Date(2026, 11, 28))).toEqual({ y: 2026, m: 11 });
    // 29 Ara 2025 Pzt: perşembe 1 Ocak 2026
    expect(haftaninAyi(new Date(2025, 11, 29))).toEqual({ y: 2026, m: 0 });
  });
});
