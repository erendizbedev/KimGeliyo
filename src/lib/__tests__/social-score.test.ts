import { describe, expect, it } from '@jest/globals';

import { countdownParts, formatEventDate, monthGrid } from '@/lib/date-utils';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { rsvpCounts, SCORE_RULES, socialScore } from '@/lib/social-score';

const ev = (startsAt: string, attendees: KimGeliyoEvent['attendees'], closed = true): KimGeliyoEvent => ({
  id: startsAt,
  ownerId: 'u1',
  reason: 'konser',
  title: 'x',
  startsAt,
  inviteeIds: Object.keys(attendees),
  location: null,
  details: '',
  notes: '',
  createdAt: startsAt,
  attendees,
  closedAt: closed ? startsAt : null,
  comments: [],
  reactions: [],
  inviteCardId: null,
  helperOrganizerId: null,
  inviteCode: null,
});

describe('sosyal puan', () => {
  it('sözünü tutan kazanır, tutmayan kaybeder', () => {
    const events = [
      ev('2026-12-10T10:00:00Z', { a: { rsvp: 'going', attended: true }, b: { rsvp: 'going', attended: false } }),
      ev('2026-12-11T10:00:00Z', { a: { rsvp: 'going', attended: true }, b: { rsvp: 'notGoing', attended: null } }),
      ev('2026-12-12T10:00:00Z', { b: { rsvp: 'notGoing', attended: null, excuse: 'iş' } }),
    ];
    expect(socialScore('a', events)).toEqual({ score: SCORE_RULES.start + 2 * SCORE_RULES.keptPromise, kept: 2, broke: 0 });
    expect(socialScore('b', events)).toEqual({
      score: SCORE_RULES.start + SCORE_RULES.brokePromise + SCORE_RULES.declinedNoExcuse + SCORE_RULES.declinedWithExcuse,
      kept: 0,
      broke: 1,
    });
  });
  it('kapanmamış etkinlik puanı etkilemez', () => {
    const events = [ev('2026-12-10T10:00:00Z', { a: { rsvp: 'going', attended: false }, b: { rsvp: 'notGoing', attended: null } }, false)];
    expect(socialScore('a', events).score).toBe(SCORE_RULES.start);
    expect(socialScore('b', events).score).toBe(SCORE_RULES.start);
  });
  it('yanıt sayıları', () => {
    const e = ev('2026-12-30T10:00:00Z', { a: { rsvp: 'going', attended: null }, b: { rsvp: 'notGoing', attended: null }, c: { rsvp: 'pending', attended: null } });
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
  it('geri sayım', () => {
    expect(countdownParts(86400e3 + 3 * 3600e3 + 5 * 60e3, 0)).toEqual(['01', '03', '05']);
    expect(countdownParts(0, 100)).toEqual(['00', '00', '00']);
  });
});
