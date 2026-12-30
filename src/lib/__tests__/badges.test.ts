import { describe, expect, it } from '@jest/globals';

import { personHistory, topAttendees, topOrganizers } from '@/lib/activity';
import { BADGES, parseBadge, parseStatsView, withAllBadges } from '@/lib/badges';
import { parseEvent, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { person, serverEvent, type ServerInvitee } from './yardimci/sahte-sunucu';

const NOW = Date.parse('2026-12-07T12:00:00Z');
let n = 0;
/** Sunucu biçiminden etkinlik; başlamışlar kapanmış sayılır (puan kapanışta işlenir). */
const ev = (ownerId: string, startsAt: string, invitees: ServerInvitee[], closed = Date.parse(startsAt) <= NOW): KimGeliyoEvent =>
  parseEvent(
    serverEvent({ id: `e${++n}`, owner: person(ownerId), starts_at: Date.parse(startsAt), closed_at: closed ? Date.parse(startsAt) + 3_600_000 : null, invitees }),
  )!;

describe('rozet kataloğu', () => {
  it('beş rozet, adları ve koşul açıklamaları var (sunucuyla aynı anahtarlar)', () => {
    expect(BADGES.map((b) => b.name)).toEqual(['Sözüne Sadık', 'Kesin Gelir', 'Gerçek Dost', 'Ortamın Arananı', 'Organizatör']);
    expect(BADGES.map((b) => b.key)).toEqual(['sozune-sadik', 'kesin-gelir', 'gercek-dost', 'ortamin-aranani', 'organizator']);
    expect(BADGES[4]).toMatchObject({ minOrganized: 100, minScore: 0 });
    for (const b of BADGES) expect(b.condition.length).toBeGreaterThan(10);
  });
});

describe('puan ve rozetler sunucudan (GET /me/stats, /users/:id/stats)', () => {
  const badge = {
    key: 'sozune-sadik',
    name: 'Sözüne Sadık',
    condition: 'En az 130 puan ve 3 kez söz verip gelme',
    min_score: 130,
    min_kept: 3,
    min_keep_rate: 0,
    min_organizers: 0,
    min_invited: 0,
  };
  it('snake_case alanlar okunur', () => {
    const v = parseStatsView({
      stats: { score: 130, invited: 4, organized: 1, kept: 3, broke: 0, declined_with_excuse: 1, declined_no_excuse: 2, organizers: 1, keep_rate: 1 },
      badges: [badge],
      next_badge: { ...badge, key: 'kesin-gelir', name: 'Kesin Gelir', min_score: 180, min_kept: 8, min_keep_rate: 0.9 },
    })!;
    expect(v.stats).toEqual({ score: 130, invited: 4, organized: 1, kept: 3, broke: 0, declinedWithExcuse: 1, declinedNoExcuse: 2, organizers: 1, keepRate: 1 });
    expect(v.badges).toEqual([{ key: 'sozune-sadik', name: 'Sözüne Sadık', condition: badge.condition, minScore: 130, minKept: 3, minKeepRate: 0, minOrganizers: 0, minInvited: 0, minOrganized: 0 }]);
    expect(v.nextBadge).toMatchObject({ key: 'kesin-gelir', minScore: 180, minKeepRate: 0.9 });
  });
  it('eksik ya da bozuk değerler 0; oran en fazla 1; rozet yoksa boş', () => {
    const v = parseStatsView({ stats: { score: -5, kept: 'x', keep_rate: 3 } })!;
    expect(v.stats).toMatchObject({ score: 0, kept: 0, keepRate: 1 });
    expect(v.badges).toEqual([]);
    expect(v.nextBadge).toBeNull();
  });
  it('bilinen rozetin adı ve koşulu gelmezse katalogdan tamamlanır; anahtarsız rozet atılır', () => {
    expect(parseBadge({ key: 'gercek-dost' })).toMatchObject({ name: 'Gerçek Dost', condition: BADGES[2].condition });
    expect(parseBadge({ name: 'Anahtarsız' })).toBeNull();
    expect(parseBadge(null)).toBeNull();
  });
  it('organizatör rozetinin etkinlik sayısı okunur', () => {
    expect(parseBadge({ key: 'organizator', min_organized: 100 })).toMatchObject({ name: 'Organizatör', minOrganized: 100 });
  });
  it('stats yoksa null', () => {
    expect(parseStatsView({ badges: [] })).toBeNull();
    expect(parseStatsView(null)).toBeNull();
  });
});

describe('ortak etkinliklerden sıralama ve geçmiş', () => {
  const events = [
    ev('a', '2026-11-01T10:00:00Z', [
      { id: 'b', rsvp: 'going', attended: true },
      { id: 'c', rsvp: 'going', attended: false },
    ]),
    ev('c', '2026-11-02T10:00:00Z', [
      { id: 'b', rsvp: 'going', attended: true },
      { id: 'a', rsvp: 'notGoing', excuse: 'iş' },
    ]),
    ev('a', '2026-11-03T10:00:00Z', [{ id: 'b', rsvp: 'notGoing' }]),
    ev('a', '2026-12-30T10:00:00Z', [{ id: 'b', rsvp: 'going' }]),
  ];
  it('sıralamalar', () => {
    expect(topOrganizers(events)).toEqual([{ id: 'a', count: 3 }, { id: 'c', count: 1 }]);
    expect(topAttendees(events, 5, NOW)).toEqual([{ id: 'b', count: 2 }]);
  });
  it('geçmiş yeniden eskiye, durumlarıyla', () => {
    expect(personHistory('b', events, NOW).map((h) => h.status)).toEqual(['going', 'declined', 'came', 'came']);
    expect(personHistory('a', events, NOW).map((h) => h.status)).toEqual(['organized', 'organized', 'excused', 'organized']);
    expect(personHistory('a', events, NOW)[2].excuse).toBe('iş');
    expect(personHistory('c', events, NOW).map((h) => h.status)).toEqual(['organized', 'noShow']);
  });
  it('başlamış ama kapanmamış etkinlik sıralamaya girmez, yoklama alınmadı görünür', () => {
    const open = ev('o', '2026-12-01T10:00:00Z', [{ id: 'a', rsvp: 'going', attended: true }], false);
    expect(personHistory('a', [open], NOW)[0].status).toBe('unmarked');
    expect(topAttendees([open])).toEqual([]);
  });
});

describe('withAllBadges', () => {
  const view = { stats: { score: 100, invited: 0, organized: 0, kept: 0, broke: 0, declinedWithExcuse: 0, declinedNoExcuse: 0, organizers: 0, keepRate: 0 }, badges: [], nextBadge: BADGES[0] };
  it('@kimgeliyo hesabında tüm rozetler açık', () => {
    const v = withAllBadges(view, 'KimGeliyo');
    expect(v?.badges.map((b) => b.key)).toEqual(BADGES.map((b) => b.key));
    expect(v?.nextBadge).toBeNull();
  });
  it('başka hesapta değişmez', () => {
    expect(withAllBadges(view, 'fatih')).toBe(view);
  });
});
