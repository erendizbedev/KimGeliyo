import { describe, expect, it } from '@jest/globals';

import { ICONS } from '@/components/kimgeliyo/icon-data';
import { LEGAL_CONTACT, LEGAL_DRAFT, LEGAL_SECTIONS, LEGAL_SUMMARY, unfilledPlaceholders } from '@/lib/legal';

describe('yasal metinler', () => {
  it('istenen bölümlerin hepsi var', () => {
    expect(LEGAL_SECTIONS.map((s) => s.id)).toEqual(['sorumluluk-reddi', 'kullanicilar-arasi', 'kvkk', 'gizlilik', 'kosullar', 'iletisim']);
  });

  it('her bölümün başlığı, özeti, içeriği ve ikonu var', () => {
    for (const s of LEGAL_SECTIONS) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.summary.length).toBeGreaterThan(0);
      expect(s.blocks.length).toBeGreaterThan(0);
      expect(s.icon in ICONS).toBe(true);
    }
    expect(LEGAL_SUMMARY.length).toBeGreaterThanOrEqual(3);
  });

  it('KVKK bölümü madde 11 haklarının 8\'ini de sayar ve 6698 sayılı Kanun anılır', () => {
    const kvkk = LEGAL_SECTIONS.find((s) => s.id === 'kvkk')!;
    const lists = kvkk.blocks.filter((b): b is { list: string[] } => typeof b !== 'string');
    expect(lists.at(-1)!.list).toHaveLength(8);
    expect(JSON.stringify(LEGAL_SECTIONS)).toContain('6698');
  });

  it('kurallarla tutarlı: ayda 2 etkinlik, katılım ücretsiz, Premium ödemesi kapalı', () => {
    const all = JSON.stringify(LEGAL_SECTIONS);
    expect(all).toContain('en fazla 2 etkinlik');
    expect(all).toContain('katılmak her zaman ücretsizdir');
    expect(all).toContain('ödeme alınmaz');
  });

  it('şirket bilgileri uydurulmadı: yer tutucu duruyor, taslak işaretli', () => {
    expect(LEGAL_DRAFT).toBe(true);
    expect(Object.values(LEGAL_CONTACT).every((v) => v.startsWith('[') && v.endsWith(']'))).toBe(true);
    expect(unfilledPlaceholders()).toEqual(expect.arrayContaining(Object.values(LEGAL_CONTACT)));
  });
});
