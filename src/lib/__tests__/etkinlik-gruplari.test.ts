import { describe, expect, it } from '@jest/globals';

import { etkinlikGrubu, grupla, tumEtkinlikOzeti } from '@/lib/etkinlik-gruplari';

// Salı 15 Aralık 2026, 23:06 (yerel saat).
const NOW = new Date(2026, 11, 15, 23, 6).getTime();
const t = (gun: number, saat = 20) => new Date(2026, 11, gun, saat, 0).getTime();

describe('etkinlikGrubu', () => {
  it('bugün ve başlamış olanlar BUGÜN', () => {
    expect(etkinlikGrubu(t(15, 20), NOW)).toBe('bugun');
    expect(etkinlikGrubu(t(13, 20), NOW)).toBe('bugun');
    expect(etkinlikGrubu(new Date(2026, 11, 15, 23, 59).getTime(), NOW)).toBe('bugun');
  });

  it('haftanın kalanı (pazara kadar) BU HAFTA', () => {
    expect(etkinlikGrubu(new Date(2026, 11, 16, 0, 0).getTime(), NOW)).toBe('buHafta');
    expect(etkinlikGrubu(t(20, 23), NOW)).toBe('buHafta');
  });

  it('sonraki pazartesiden itibaren GELECEK HAFTA, ardından SONRA', () => {
    expect(etkinlikGrubu(new Date(2026, 11, 21, 0, 0).getTime(), NOW)).toBe('gelecekHafta');
    expect(etkinlikGrubu(t(27, 23), NOW)).toBe('gelecekHafta');
    expect(etkinlikGrubu(new Date(2026, 11, 28, 0, 0).getTime(), NOW)).toBe('sonra');
    expect(etkinlikGrubu(t(31, 21), NOW)).toBe('sonra');
  });

  it('pazar günü bakınca ertesi gün gelecek haftadır', () => {
    const pazar = new Date(2026, 11, 20, 10, 0).getTime();
    expect(etkinlikGrubu(t(21, 9), pazar)).toBe('gelecekHafta');
  });
});

describe('grupla', () => {
  it('sırayı korur, boş kümeyi atlar', () => {
    const items = [
      { id: 'a', at: new Date(t(15)).toISOString() },
      { id: 'b', at: new Date(t(16)).toISOString() },
      { id: 'c', at: new Date(t(19)).toISOString() },
      { id: 'd', at: new Date(t(31)).toISOString() },
    ];
    const g = grupla(items, (i) => i.at, NOW);
    expect(g.map((x) => x.label)).toEqual(['Bugün', 'Bu hafta', 'Sonra']);
    expect(g[1].items.map((i) => i.id)).toEqual(['b', 'c']);
  });

  it('boş liste boş döner', () => {
    expect(grupla([], () => '', NOW)).toEqual([]);
  });
});

describe('tumEtkinlikOzeti', () => {
  it('sıfır olan parçayı atlar', () => {
    expect(tumEtkinlikOzeti(2, 1)).toEqual({ davet: '2 davet yanıt bekliyor', siradaki: '1 sıradaki', bos: false });
    expect(tumEtkinlikOzeti(0, 3)).toEqual({ davet: null, siradaki: '3 sıradaki', bos: false });
    expect(tumEtkinlikOzeti(0, 0).bos).toBe(true);
  });
});
