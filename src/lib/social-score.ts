import { reasonPoints } from '@/lib/event-points';
import type { Attendee, KimGeliyoEvent } from '@/lib/kimgeliyo-service';

/**
 * Sosyal puan (sadakat): sözünü tutan kazanır, "katılıyorum" deyip gelmeyen kaybeder.
 * Puan sunucuda hesaplanır (api/API.md 6.4); bu kurallar "Sosyal puan" ekranındaki açıklama
 * ve etkinlik geçmişindeki +/− işaretleri içindir, sunucudakiyle aynıdır.
 */
export const SCORE_RULES = {
  start: 100,
  /** "Katılıyorum" dedi ve geldi: etkinliğin puanı (event-points.ts, +10…+25) × rozet çarpanı */
  /** "Katılıyorum" dedi, gelmedi */
  brokePromise: -25,
  /** Mazeretini yazarak "Katılamıyorum" dedi */
  declinedWithExcuse: 0,
  /** Mazeretsiz "Katılamıyorum" */
  declinedNoExcuse: -2,
} as const;

/** Tek bir yanıtın taban puan etkisi, rozet çarpanı hariç (etkinlik kapanmadıysa ya da yoklama yoksa 0). */
export function attendeeDelta(a: Attendee | undefined, eventDone: boolean, reason?: string | null): number {
  if (!a || !eventDone) return 0;
  if (a.rsvp === 'going') {
    if (a.attended === true) return reasonPoints(reason);
    if (a.attended === false) return SCORE_RULES.brokePromise;
    return 0;
  }
  if (a.rsvp === 'notGoing') return a.excuse ? SCORE_RULES.declinedWithExcuse : SCORE_RULES.declinedNoExcuse;
  return 0;
}

/** Etkinlikteki yanıt sayıları (sunucunun saydığı). */
export function rsvpCounts(e: Pick<KimGeliyoEvent, 'counts'>) {
  return e.counts;
}
