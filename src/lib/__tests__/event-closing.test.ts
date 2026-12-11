import { describe, expect, it } from '@jest/globals';

import { eventIdFromData, reminderId, startReminderContent } from '@/lib/event-reminders';
import {
  canSupport,
  createKimGeliyoService,
  EventClosedError,
  isParticipant,
  needsClosing,
  NotParticipantError,
  REACTION_KINDS,
  reactionSummary,
  type NewEventInput,
} from '@/lib/kimgeliyo-service';
import type { KeyValueStore } from '@/lib/local-auth-service';
import { SCORE_RULES, socialScore } from '@/lib/social-score';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      data.set(k, v);
    },
    removeItem: async (k) => {
      data.delete(k);
    },
  };
}

const NOW = Date.parse('2026-12-07T12:00:00Z');
const START = '2026-12-10T18:00:00Z';
const AFTER = Date.parse('2026-12-10T20:00:00Z');

function make() {
  let n = 0;
  let now = NOW;
  const store = memoryStore();
  const svc = createKimGeliyoService({ store, newId: () => `id${++n}`, now: () => now });
  return { svc, store, setNow: (t: number) => (now = t) };
}

const input = (): NewEventInput => ({
  reason: 'hali-saha',
  title: 'Maç',
  startsAt: START,
  inviteeIds: ['a', 'b', 'c', 'd'],
  location: null,
  details: '',
  notes: '',
});

/** a, b geliyor; c mazeretsiz gelmiyor; d yanıt vermedi. */
async function started() {
  const t = make();
  const ev = await t.svc.createEvent('u1', input());
  await t.svc.setRsvp('u1', ev.id, 'a', 'going');
  await t.svc.setRsvp('u1', ev.id, 'b', 'going');
  await t.svc.setRsvp('u1', ev.id, 'c', 'notGoing');
  t.setNow(AFTER);
  return { ...t, id: ev.id };
}

describe('etkinlik başlayınca', () => {
  it('yeni etkinlik açık başlar; saati gelince kapatılmayı bekler', async () => {
    const { svc } = make();
    const ev = await svc.createEvent('u1', input());
    expect(ev.closedAt).toBeNull();
    expect(ev.comments).toEqual([]);
    expect(needsClosing(ev, NOW)).toBe(false);
    expect(needsClosing(ev, AFTER)).toBe(true);
    expect(needsClosing({ ...ev, closedAt: START }, AFTER)).toBe(false);
  });

  it('bildirim metni ve kimliği', () => {
    const c = startReminderContent({ id: 'e1', title: 'Maç' });
    expect(c.title).toBe('"Maç" başladı');
    expect(c.body).toContain('Gelmeyenleri işaretle');
    expect(eventIdFromData(c.data)).toBe('e1');
    expect(eventIdFromData({})).toBeNull();
    expect(eventIdFromData(null)).toBeNull();
    expect(reminderId('e1')).toBe('etkinlik-basladi-e1');
  });

  it('eski kayıtlar (yeni alanlar yok) okunur', async () => {
    const { svc, store } = make();
    const ev = await svc.createEvent('u1', input());
    const raw = JSON.parse(store.data.get('kimgeliyo.events.u1')!);
    delete raw[0].closedAt;
    delete raw[0].comments;
    delete raw[0].reactions;
    store.data.set('kimgeliyo.events.u1', JSON.stringify(raw));
    const e = await svc.getEvent('u1', ev.id);
    expect(e).toMatchObject({ closedAt: null, comments: [], reactions: [] });
  });
});

describe('etkinliği kapatma', () => {
  it('saat gelmeden kapanmaz', async () => {
    const { svc } = make();
    const ev = await svc.createEvent('u1', input());
    await expect(svc.closeEvent('u1', ev.id)).rejects.toThrow('saati gelmeden');
  });

  it('"herkes geldi": işaretlenmeyen geliyorlar geldi sayılır, puanlar işlenir', async () => {
    const { svc, id } = await started();
    const e = await svc.closeEvent('u1', id);
    expect(e.closedAt).toBe(new Date(AFTER).toISOString());
    expect(e.attendees.a.attended).toBe(true);
    expect(e.attendees.b.attended).toBe(true);
    expect(e.attendees.c.attended).toBeNull();
    expect(socialScore('a', [e]).score).toBe(SCORE_RULES.start + SCORE_RULES.keptPromise);
    expect(socialScore('c', [e]).score).toBe(SCORE_RULES.start + SCORE_RULES.declinedNoExcuse);
    expect(socialScore('d', [e]).score).toBe(SCORE_RULES.start);
  });

  it('"şu gelmedi": gelmeyen puan kaybeder', async () => {
    const { svc, id } = await started();
    await svc.setAttendance('u1', id, 'b', false);
    const before = (await svc.getEvent('u1', id))!;
    expect(socialScore('b', [before]).score).toBe(SCORE_RULES.start);
    const e = await svc.closeEvent('u1', id);
    expect(e.attendees.b.attended).toBe(false);
    expect(socialScore('b', [e])).toEqual({ score: SCORE_RULES.start + SCORE_RULES.brokePromise, kept: 0, broke: 1 });
  });

  it('kapanınca yanıt, yoklama ve tekrar kapatma kilitlenir', async () => {
    const { svc, id } = await started();
    await svc.closeEvent('u1', id);
    await expect(svc.closeEvent('u1', id)).rejects.toBeInstanceOf(EventClosedError);
    await expect(svc.setAttendance('u1', id, 'a', false)).rejects.toBeInstanceOf(EventClosedError);
    await expect(svc.setRsvp('u1', id, 'd', 'going')).rejects.toBeInstanceOf(EventClosedError);
  });
});

describe('yorum ve beğeni', () => {
  it('kapanmadan yorum yok', async () => {
    const { svc, id } = await started();
    await expect(svc.addComment('u1', id, 'u1', 'selam')).rejects.toThrow('kapandıktan sonra');
    await expect(svc.toggleReaction('u1', id, 'u1', 'like', 'id9')).rejects.toThrow('kapandıktan sonra');
  });

  it('katılacaklar etkinliği önceden kalp ve beğeniyle destekler', async () => {
    const { svc } = make();
    const ev = await svc.createEvent('u1', input());
    await svc.setRsvp('u1', ev.id, 'a', 'going');
    await svc.setRsvp('u1', ev.id, 'c', 'notGoing');
    let e = await svc.toggleReaction('u1', ev.id, 'a', 'heart');
    e = await svc.toggleReaction('u1', ev.id, 'u1', 'like');
    expect(REACTION_KINDS.map((k) => reactionSummary(e.reactions, k, 'a'))).toEqual([
      { count: 1, mine: false },
      { count: 1, mine: true },
    ]);
    await expect(svc.toggleReaction('u1', ev.id, 'a', 'thanks' as never)).rejects.toThrow('Bilinmeyen tepki');
    await expect(svc.toggleReaction('u1', ev.id, 'c', 'heart')).rejects.toBeInstanceOf(NotParticipantError);
    await expect(svc.toggleReaction('u1', ev.id, 'd', 'heart')).rejects.toBeInstanceOf(NotParticipantError);
    expect(canSupport(e, 'a')).toBe(true);
    expect(canSupport({ ...e, attendees: { ...e.attendees, a: { rsvp: 'going', attended: false } } }, 'a')).toBe(false);
  });

  it('yalnızca organizatör ve gelenler katılımcıdır', async () => {
    const { svc, id } = await started();
    await svc.setAttendance('u1', id, 'b', false);
    const e = await svc.closeEvent('u1', id);
    expect(isParticipant(e, 'u1')).toBe(true);
    expect(isParticipant(e, 'a')).toBe(true);
    expect(['b', 'c', 'd', 'x'].map((p) => isParticipant(e, p))).toEqual([false, false, false, false]);
    await expect(svc.addComment('u1', id, 'b', 'ben de vardım')).rejects.toBeInstanceOf(NotParticipantError);
    await expect(svc.toggleReaction('u1', id, 'c', 'like')).rejects.toBeInstanceOf(NotParticipantError);
    await expect(svc.toggleReaction('u1', id, 'b', 'like')).rejects.toBeInstanceOf(NotParticipantError);
  });

  it('yorum yazılır, boş ya da uzun olamaz, silinir', async () => {
    const { svc, id } = await started();
    await svc.closeEvent('u1', id);
    await expect(svc.addComment('u1', id, 'u1', '   ')).rejects.toThrow('boş');
    await expect(svc.addComment('u1', id, 'u1', 'x'.repeat(501))).rejects.toThrow('500');
    let e = await svc.addComment('u1', id, 'a', '  harika maçtı ');
    e = await svc.addComment('u1', id, 'u1', 'tekrar yapalım');
    expect(e.comments.map((c) => [c.authorId, c.text])).toEqual([
      ['a', 'harika maçtı'],
      ['u1', 'tekrar yapalım'],
    ]);
    const [ca, cu] = e.comments;
    await expect(svc.deleteComment('u1', id, cu.id, 'a')).rejects.toThrow('yalnızca yazan');
    e = await svc.deleteComment('u1', id, ca.id, 'u1'); // organizatör silebilir
    e = await svc.deleteComment('u1', id, cu.id, 'u1');
    expect(e.comments).toEqual([]);
  });

  it('tepki aç/kapa: etkinliğe ve yoruma', async () => {
    const { svc, id } = await started();
    await svc.closeEvent('u1', id);
    let e = await svc.toggleReaction('u1', id, 'u1', 'like');
    e = await svc.toggleReaction('u1', id, 'a', 'like');
    expect(reactionSummary(e.reactions, 'like', 'u1')).toEqual({ count: 2, mine: true });
    e = await svc.toggleReaction('u1', id, 'u1', 'like');
    expect(reactionSummary(e.reactions, 'like', 'u1')).toEqual({ count: 1, mine: false });

    e = await svc.addComment('u1', id, 'a', 'süperdi');
    const cid = e.comments[0].id;
    e = await svc.toggleReaction('u1', id, 'u1', 'like', cid);
    expect(reactionSummary(e.comments[0].reactions, 'like', 'u1')).toEqual({ count: 1, mine: true });
    await expect(svc.toggleReaction('u1', id, 'u1', 'like', 'yok')).rejects.toThrow('Yorum bulunamadı');
    // @ts-expect-error bilinmeyen tür
    await expect(svc.toggleReaction('u1', id, 'u1', 'kalp')).rejects.toThrow('Bilinmeyen');
  });
});
