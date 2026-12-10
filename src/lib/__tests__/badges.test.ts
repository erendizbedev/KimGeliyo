import { describe, expect, it } from '@jest/globals';

import { personHistory, topAttendees, topOrganizers } from '@/lib/activity';
import { BADGES, earnedBadges, hasBadge, nextBadge, personStats, type PersonStats } from '@/lib/badges';
import { DEMO_FRIENDS } from '@/lib/demo-friends';
import { DEMO_HISTORY_COUNT, demoHistory } from '@/lib/demo-history';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { SCORE_RULES } from '@/lib/social-score';

const NOW = Date.parse('2026-12-07T12:00:00Z');
let n = 0;
const ev = (ownerId: string, startsAt: string, attendees: KimGeliyoEvent['attendees']): KimGeliyoEvent => ({
  id: `e${++n}`,
  ownerId,
  reason: 'kahve',
  title: 'Kahve',
  startsAt,
  inviteeIds: Object.keys(attendees),
  location: null,
  details: '',
  notes: '',
  createdAt: startsAt,
  attendees,
  // Testte başlamış etkinlikler kapanmış sayılır (puan kapanışta işlenir).
  closedAt: Date.parse(startsAt) <= NOW ? startsAt : null,
  comments: [],
  reactions: [],
  inviteCardId: null,
  helperOrganizerId: null,
  inviteCode: null,
});
const stats = (p: Partial<PersonStats>): PersonStats => ({
  score: 100, invited: 0, organized: 0, kept: 0, broke: 0, declinedWithExcuse: 0, declinedNoExcuse: 0, organizers: 0, keepRate: 0, ...p,
});
const badge = (key: string) => BADGES.find((b) => b.key === key)!;

describe('rozetler', () => {
  it('dört rozet, adları ve koşul açıklamaları var', () => {
    expect(BADGES.map((b) => b.name)).toEqual(['Sözüne sadık', 'Kesin gelir', 'Gerçek dost', 'Ortamın arananı']);
    for (const b of BADGES) expect(b.condition.length).toBeGreaterThan(10);
  });
  it('eşikler: Sözüne sadık', () => {
    expect(hasBadge(badge('sozune-sadik'), stats({ score: 130, kept: 3 }))).toBe(true);
    expect(hasBadge(badge('sozune-sadik'), stats({ score: 129, kept: 3 }))).toBe(false);
    expect(hasBadge(badge('sozune-sadik'), stats({ score: 200, kept: 2 }))).toBe(false);
  });
  it('eşikler: Kesin gelir sözünü tutma oranı ister', () => {
    expect(hasBadge(badge('kesin-gelir'), stats({ score: 180, kept: 9, keepRate: 0.9 }))).toBe(true);
    expect(hasBadge(badge('kesin-gelir'), stats({ score: 180, kept: 9, keepRate: 0.89 }))).toBe(false);
  });
  it('eşikler: Gerçek dost ve Ortamın arananı', () => {
    expect(hasBadge(badge('gercek-dost'), stats({ score: 250, organizers: 5 }))).toBe(true);
    expect(hasBadge(badge('gercek-dost'), stats({ score: 250, organizers: 4 }))).toBe(false);
    expect(hasBadge(badge('ortamin-aranani'), stats({ score: 300, invited: 20 }))).toBe(true);
    expect(hasBadge(badge('ortamin-aranani'), stats({ score: 300, invited: 19 }))).toBe(false);
  });
  it('sıradaki rozet', () => {
    expect(nextBadge(stats({}))?.key).toBe('sozune-sadik');
    expect(nextBadge(stats({ score: 999, kept: 99, keepRate: 1, organizers: 9, invited: 99 }))).toBeNull();
  });
});

describe('kişi istatistikleri ve geçmiş', () => {
  const events = [
    ev('a', '2026-11-01T10:00:00Z', { b: { rsvp: 'going', attended: true }, c: { rsvp: 'going', attended: false } }),
    ev('c', '2026-11-02T10:00:00Z', { b: { rsvp: 'going', attended: true }, a: { rsvp: 'notGoing', attended: null, excuse: 'iş' } }),
    ev('a', '2026-11-03T10:00:00Z', { b: { rsvp: 'notGoing', attended: null } }),
    ev('a', '2026-12-30T10:00:00Z', { b: { rsvp: 'going', attended: null } }),
  ];
  it('puan, sayılar, farklı organizatör', () => {
    const s = personStats('b', events, NOW);
    expect(s).toMatchObject({ invited: 4, kept: 2, broke: 0, declinedNoExcuse: 1, organizers: 2, keepRate: 1 });
    expect(s.score).toBe(SCORE_RULES.start + 2 * SCORE_RULES.keptPromise + SCORE_RULES.declinedNoExcuse);
    expect(personStats('a', events, NOW).organized).toBe(3);
  });
  it('sıralamalar', () => {
    expect(topOrganizers(events)).toEqual([{ id: 'a', count: 3 }, { id: 'c', count: 1 }]);
    expect(topAttendees(events, 5, NOW)).toEqual([{ id: 'b', count: 2 }]);
  });
  it('geçmiş yeniden eskiye, durumlarıyla', () => {
    expect(personHistory('b', events, NOW).map((h) => h.status)).toEqual(['going', 'declined', 'came', 'came']);
    expect(personHistory('a', events, NOW).map((h) => h.status)).toEqual(['organized', 'organized', 'excused', 'organized']);
    expect(personHistory('c', events, NOW).map((h) => h.status)).toEqual(['organized', 'noShow']);
  });
});

describe('demo geçmiş', () => {
  const h = demoHistory('me');
  it('her seferinde aynı ve tutarlı', () => {
    expect(demoHistory('me')).toEqual(h);
    expect(h).toHaveLength(DEMO_HISTORY_COUNT);
    const ids = new Set(['me', ...DEMO_FRIENDS.map((f) => f.id)]);
    for (const e of h) {
      expect(Date.parse(e.startsAt)).toBeLessThan(NOW);
      expect(ids.has(e.ownerId)).toBe(true);
      expect(e.inviteeIds).not.toContain(e.ownerId);
      expect(new Set(e.inviteeIds).size).toBe(e.inviteeIds.length);
      for (const id of e.inviteeIds) {
        expect(ids.has(id)).toBe(true);
        const a = e.attendees[id];
        if (a.rsvp === 'notGoing') expect(a.attended).toBeNull();
      }
    }
  });
  it('her rozeti en az bir kişi taşır, kullanıcı da listede', () => {
    const all = ['me', ...DEMO_FRIENDS.map((f) => f.id)].map((id) => earnedBadges(personStats(id, h, NOW)));
    for (const b of BADGES) expect(all.some((list) => list.includes(b))).toBe(true);
    expect(topOrganizers(h).length).toBe(5);
    expect(topAttendees(h, 5, NOW).length).toBe(5);
  });
});

describe('kapanış kuralı', () => {
  it('başlamış ama kapanmamış etkinlik puana ve rozete sayılmaz', () => {
    const open: KimGeliyoEvent = { ...ev('o', '2026-12-01T10:00:00Z', { a: { rsvp: 'going', attended: false } }), closedAt: null };
    const s = personStats('a', [open], NOW);
    expect(s.score).toBe(SCORE_RULES.start);
    expect(s.broke).toBe(0);
    expect(personHistory('a', [open], NOW)[0].status).toBe('unmarked');
    expect(topAttendees([{ ...open, attendees: { a: { rsvp: 'going', attended: true } } }])).toEqual([]);
  });
  it('kapanınca işlenir', () => {
    const closed = ev('o', '2026-12-01T10:00:00Z', { a: { rsvp: 'going', attended: false } });
    expect(personStats('a', [closed], NOW).score).toBe(SCORE_RULES.start + SCORE_RULES.brokePromise);
  });
});
