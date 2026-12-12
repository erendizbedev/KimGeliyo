import { describe, expect, it } from '@jest/globals';

import { countdownParts, formatEventDate, formatTrDay, monthGrid } from '@/lib/date-utils';
import { parseEvent } from '@/lib/kimgeliyo-service';
import { attendeeDelta, rsvpCounts, SCORE_RULES } from '@/lib/social-score';
import { serverEvent } from './yardimci/sahte-sunucu';

describe('sosyal puan kuralları (hesap sunucuda, burada yalnızca gösterim)', () => {
  it('kurallar sunucuyla aynı (api/API.md 6.4)', () => {
    expect(SCORE_RULES).toMatchObject({ start: 100, brokePromise: -25, declinedWithExcuse: 0, declinedNoExcuse: -2 });
  });
  it('kişi başına puan etkisi', () => {
    expect(attendeeDelta({ rsvp: 'going', attended: true }, true, 'hali-saha')).toBe(20);
    expect(attendeeDelta({ rsvp: 'going', attended: true }, true, 'okey-partisi')).toBe(10);
    expect(attendeeDelta({ rsvp: 'going', attended: false }, true)).toBe(SCORE_RULES.brokePromise);
    expect(attendeeDelta({ rsvp: 'notGoing', attended: null, excuse: 'iş' }, true)).toBe(SCORE_RULES.declinedWithExcuse);
    expect(attendeeDelta({ rsvp: 'notGoing', attended: null }, true)).toBe(SCORE_RULES.declinedNoExcuse);
    expect(attendeeDelta({ rsvp: 'pending', attended: null }, true)).toBe(0);
    expect(attendeeDelta({ rsvp: 'going', attended: true }, false)).toBe(0);
    expect(attendeeDelta(undefined, true)).toBe(0);
  });
  it('yanıt sayıları sunucunun counts alanından', () => {
    const e = parseEvent(serverEvent({ invitees: [{ id: 'a', rsvp: 'going' }, { id: 'b', rsvp: 'notGoing' }, { id: 'c' }] }))!;
    expect(rsvpCounts(e)).toEqual({ going: 1, notGoing: 1, pending: 1 });
  });
});

describe('tarih yardımcıları', () => {
  it('takvim Pazartesi başlar (Aralık 2026 Salı ile başlar)', () => {
    const g = monthGrid(2026, 11);
    expect(g.slice(0, 2)).toEqual([null, 1]);
    expect(g.length % 7).toBe(0);
    expect(g.filter((x) => x !== null)).toHaveLength(31);
  });
  it('Türkçe tarih yazımı', () => {
    const d = new Date(2026, 11, 12, 20, 5);
    expect(formatEventDate(d.toISOString())).toBe('12 Aralık Cumartesi · 20:05');
  });
  it('gün yazımı Türkiye saatine göre', () => {
    expect(formatTrDay(Date.parse('2026-12-31T21:00:00Z'))).toBe('1 Ocak');
    expect(formatTrDay(Date.parse('2026-12-31T20:59:00Z'))).toBe('31 Aralık');
  });
  it('geri sayım', () => {
    expect(countdownParts(86400e3 + 3 * 3600e3 + 5 * 60e3, 0)).toEqual(['01', '03', '05']);
    expect(countdownParts(0, 100)).toEqual(['00', '00', '00']);
  });
});
