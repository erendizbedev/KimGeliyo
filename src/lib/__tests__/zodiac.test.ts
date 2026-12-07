import { describe, expect, it } from '@jest/globals';

import { DEMO_FRIENDS } from '@/lib/demo-friends';
import {
  daysInMonth,
  formatBirthDate,
  isValidBirthDate,
  parseBirthDate,
  ZODIAC_SIGNS,
  zodiacFor,
  zodiacFromBirthDate,
} from '@/lib/zodiac';

const NOW = new Date(2026, 11, 7, 12, 0).getTime(); // 7 Aralık 2026

describe('zodiacFor', () => {
  // [ay, gün, beklenen burç adı] — her burcun ilk ve son günü
  const cases: [number, number, string][] = [
    [3, 21, 'Koç'], [4, 19, 'Koç'],
    [4, 20, 'Boğa'], [5, 20, 'Boğa'],
    [5, 21, 'İkizler'], [6, 20, 'İkizler'],
    [6, 21, 'Yengeç'], [7, 22, 'Yengeç'],
    [7, 23, 'Aslan'], [8, 22, 'Aslan'],
    [8, 23, 'Başak'], [9, 22, 'Başak'],
    [9, 23, 'Terazi'], [10, 22, 'Terazi'],
    [10, 23, 'Akrep'], [11, 21, 'Akrep'],
    [11, 22, 'Yay'], [12, 21, 'Yay'],
    [12, 22, 'Oğlak'], [12, 31, 'Oğlak'], [1, 1, 'Oğlak'], [1, 19, 'Oğlak'],
    [1, 20, 'Kova'], [2, 18, 'Kova'],
    [2, 19, 'Balık'], [2, 29, 'Balık'], [3, 20, 'Balık'],
  ];
  it.each(cases)('%i/%i → %s', (m, d, name) => {
    expect(zodiacFor(m, d).name).toBe(name);
  });

  it('yılın her günü tam olarak bir burca düşer', () => {
    for (let m = 1; m <= 12; m++) {
      for (let d = 1; d <= daysInMonth(2024, m); d++) {
        const md = m * 100 + d;
        const hits = ZODIAC_SIGNS.filter((s) => {
          const from = s.from[0] * 100 + s.from[1];
          const to = s.to[0] * 100 + s.to[1];
          return from <= to ? md >= from && md <= to : md >= from || md <= to;
        });
        expect(hits).toHaveLength(1);
      }
    }
  });

  it('12 farklı burç var', () => {
    expect(new Set(ZODIAC_SIGNS.map((s) => s.id)).size).toBe(12);
  });
});

describe('doğum tarihi', () => {
  it('geçerli tarihten burç bulur', () => {
    expect(zodiacFromBirthDate('1995-03-15')?.id).toBe('pisces');
    expect(zodiacFromBirthDate('2000-08-23')?.name).toBe('Başak');
  });

  it('tarih yoksa ya da bozuksa burç yok', () => {
    expect(zodiacFromBirthDate(null)).toBeNull();
    expect(zodiacFromBirthDate(undefined)).toBeNull();
    expect(zodiacFromBirthDate('1995-13-01')).toBeNull();
    expect(zodiacFromBirthDate('15.03.1995')).toBeNull();
  });

  it('takvimde olmayan günleri reddeder', () => {
    expect(parseBirthDate('2023-02-29')).toBeNull();
    expect(parseBirthDate('2024-02-29')).toEqual({ y: 2024, m: 2, d: 29 });
    expect(parseBirthDate('1990-04-31')).toBeNull();
    expect(parseBirthDate('1990-00-10')).toBeNull();
    expect(parseBirthDate('1990-01-00')).toBeNull();
    expect(parseBirthDate(19900101)).toBeNull();
  });

  it('gelecek tarihi ve 1900 öncesini reddeder, bugünü kabul eder', () => {
    expect(isValidBirthDate('2026-12-07', NOW)).toBe(true);
    expect(isValidBirthDate('2026-12-08', NOW)).toBe(false);
    expect(isValidBirthDate('2030-01-01', NOW)).toBe(false);
    expect(isValidBirthDate('1899-12-31', NOW)).toBe(false);
    expect(isValidBirthDate('1900-01-01', NOW)).toBe(true);
    expect(isValidBirthDate('', NOW)).toBe(false);
  });

  it('Türkçe biçimler', () => {
    expect(formatBirthDate('1995-03-15')).toBe('15 Mart 1995');
    expect(formatBirthDate('yok')).toBe('');
  });
});

describe('demo arkadaşlar', () => {
  it('25 demo arkadaşın geçerli doğum tarihi var ve 12 burcun hepsi görünür', () => {
    expect(DEMO_FRIENDS).toHaveLength(25);
    for (const f of DEMO_FRIENDS) expect(isValidBirthDate(f.birth_date, NOW)).toBe(true);
    expect(new Set(DEMO_FRIENDS.map((f) => zodiacFromBirthDate(f.birth_date)?.id)).size).toBe(12);
  });
});
