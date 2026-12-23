import { describe, expect, it } from '@jest/globals';

import { DAVET_METINLERI, etkinlikDavetMetni } from '@/lib/davet-metinleri';
import { EVENT_REASONS } from '@/lib/event-reasons';

const LINK = 'https://kimgeliyo.com/e/abc';

describe('etkinliğe özel davet metni', () => {
  it('her etkinlik türünün ayrı metni var, fazlası yok', () => {
    expect(Object.keys(DAVET_METINLERI).sort()).toEqual(EVENT_REASONS.map((r) => r.key).sort());
    const acilislar = Object.values(DAVET_METINLERI).map((m) => m[1]);
    expect(new Set(acilislar).size).toBe(acilislar.length);
  });

  it('ad, başlık, tarih ya da yer boşken de düzgün okunur; bağlantı tek başına son satır', () => {
    for (const { key } of EVENT_REASONS)
      for (let i = 0; i < 16; i++) {
        const m = etkinlikDavetMetni({ tur: key, kim: i & 1 ? 'Muhammed' : ' ', baslik: i & 2 ? 'Buluşma' : '', tarih: i & 4 ? '26 Aralık Cumartesi · 19:00' : '', yer: i & 8 ? 'Moda' : undefined, baglanti: LINK });
        expect(m.split('\n').pop()).toBe(LINK);
        expect(m).toContain(i & 1 ? 'Muhammed ' : 'Bir arkadaşın ');
        expect(m).not.toMatch(/undefined|null|\{|\n{3}|^\s| {2}|[📅📍] *\n/u);
        expect(m).not.toMatch(/dijital davetiye|LCV/i);
      }
  });

  it('kapanmış etkinlik davet etmez: soru yok, bilgi ve bağlantı var', () => {
    for (const { key } of EVENT_REASONS) {
      const m = etkinlikDavetMetni({ tur: key, kim: 'Ali', baslik: 'Buluşma', tarih: '26 Aralık', baglanti: LINK, bitti: true });
      expect(m).not.toContain('?');
      expect(m).toContain('Buluşma');
      expect(m.split('\n').pop()).toBe(LINK);
      expect(m).toContain(key === 'cenaze' ? 'Başımız sağ olsun.' : 'Bu etkinlik tamamlandı.');
    }
  });

  it('bilinmeyen tür genel metni kullanır; addaki özel işaretler bozulmaz', () => {
    const m = etkinlikDavetMetni({ tur: 'olmayan', kim: '$& Ali', baslik: 'X', tarih: '' });
    expect(m).toContain(DAVET_METINLERI.diger[1]);
    expect(m).toContain('$& Ali seni bekliyor.');
  });

  it('cenaze metni sade: emoji ve soru yok', () => {
    const m = etkinlikDavetMetni({ tur: 'cenaze', kim: 'Ali', baslik: 'Cenaze merasimi', tarih: '26 Aralık Cumartesi · 13:00', yer: 'Merkez Camii' });
    expect(m).not.toMatch(/[📅📍]/u);
    expect(m.startsWith('Başımız sağ olsun.\n')).toBe(true);
    expect(m).not.toContain('?');
  });
});
