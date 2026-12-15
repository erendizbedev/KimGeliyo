import { describe, expect, it } from '@jest/globals';

import { formatShortDate, halkaSayaci } from '@/lib/date-utils';

const DK = 60e3;
const SA = 60 * DK;
const GUN = 24 * SA;

describe('halkaSayaci', () => {
  it('1 günden az kala saat:dakika gösterir', () => {
    const r = halkaSayaci(20 * SA + 54 * DK, 0);
    expect(r.ust).toBe('20:54');
    expect(r.alt).toBe('sa : dk');
    expect(r.oran).toBeCloseTo((20 * 60 + 54) / (24 * 60));
  });

  it('23:59 ile başlar, saniyeyi aşağı yuvarlar', () => {
    expect(halkaSayaci(GUN - 1, 0).ust).toBe('23:59');
    expect(halkaSayaci(5 * DK + 30e3, 0).ust).toBe('00:05');
  });

  it('1 gün ve fazlasında gün, altında saat ve dakika', () => {
    const r = halkaSayaci(3 * GUN + 4 * SA + 12 * DK, 0);
    expect(r).toEqual({ ust: '3g', alt: '4sa 12dk', oran: (3 * GUN + 4 * SA + 12 * DK) / (7 * GUN) });
    expect(halkaSayaci(GUN, 0).ust).toBe('1g');
  });

  it('7 günden uzakta halka dolu, geçmişte boş', () => {
    expect(halkaSayaci(10 * GUN, 0).oran).toBe(1);
    expect(halkaSayaci(0, 5 * DK)).toEqual({ ust: '00:00', alt: 'sa : dk', oran: 0 });
  });
});

describe('formatShortDate', () => {
  it('kısa gün, ay ve saat', () => {
    expect(formatShortDate(new Date(2026, 11, 16, 20, 0).toISOString())).toBe('Çar 16 Ara · 20:00');
  });

  it('geçersiz tarihte boş', () => {
    expect(formatShortDate('x')).toBe('');
  });
});
