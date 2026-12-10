import type { Attendee, KimGeliyoEvent } from '@/lib/kimgeliyo-service';

/**
 * Sosyal puan (sadakat): sözünü tutan kazanır, "katılıyorum" deyip gelmeyen kaybeder.
 * Puanlar tek yerde; değiştirmek için yalnızca burası düzenlenir.
 */
export const SCORE_RULES = {
  start: 100,
  /** "Katılıyorum" dedi ve geldi */
  keptPromise: 10,
  /** "Katılıyorum" dedi, gelmedi */
  brokePromise: -25,
  /** Mazeretini yazarak "Katılamıyorum" dedi */
  declinedWithExcuse: 0,
  /** Mazeretsiz "Katılamıyorum" */
  declinedNoExcuse: -2,
} as const;

/** Tek bir yanıtın puan etkisi (etkinlik kapanmadıysa ya da yoklama yoksa 0). */
export function attendeeDelta(a: Attendee | undefined, eventDone: boolean): number {
  if (!a || !eventDone) return 0;
  if (a.rsvp === 'going') {
    if (a.attended === true) return SCORE_RULES.keptPromise;
    if (a.attended === false) return SCORE_RULES.brokePromise;
    return 0;
  }
  if (a.rsvp === 'notGoing') return a.excuse ? SCORE_RULES.declinedWithExcuse : SCORE_RULES.declinedNoExcuse;
  return 0;
}

export type ScoreSummary = { score: number; kept: number; broke: number };

/**
 * Kişinin sosyal puanı. Yalnızca organizatörün kapattığı etkinlikler sayılır:
 * yoklama kapanışta kesinleşir, puan o zaman işlenir.
 */
export function socialScore(friendId: string, events: Pick<KimGeliyoEvent, 'attendees' | 'closedAt'>[]): ScoreSummary {
  let score: number = SCORE_RULES.start;
  let kept = 0;
  let broke = 0;
  for (const e of events) {
    const a = e.attendees?.[friendId];
    const done = !!e.closedAt;
    score += attendeeDelta(a, done);
    if (done && a?.rsvp === 'going' && a.attended === true) kept++;
    if (done && a?.rsvp === 'going' && a.attended === false) broke++;
  }
  return { score: Math.max(0, score), kept, broke };
}

/** Etkinlikteki yanıt sayıları. */
export function rsvpCounts(e: KimGeliyoEvent) {
  let going = 0;
  let notGoing = 0;
  let pending = 0;
  for (const id of e.inviteeIds) {
    const r = e.attendees?.[id]?.rsvp ?? 'pending';
    if (r === 'going') going++;
    else if (r === 'notGoing') notGoing++;
    else pending++;
  }
  return { going, notGoing, pending };
}
