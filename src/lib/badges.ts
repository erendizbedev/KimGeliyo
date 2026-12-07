import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { attendeeDelta, SCORE_RULES } from '@/lib/social-score';

/**
 * Sosyal puan rozetleri. Eşikler tek yerde; değiştirmek için yalnızca BADGES düzenlenir.
 * Rozet, kişinin TÜM koşulları sağladığında verilir; puan düşünce rozet de gider.
 */
export type BadgeRule = {
  key: string;
  name: string;
  /** Uygulamada görünen kısa koşul açıklaması */
  condition: string;
  minScore: number;
  /** "Katılıyorum" deyip geldiği etkinlik sayısı */
  minKept: number;
  /** Sözünü tutma oranı: geldi / (geldi + gelmedi), 0-1 */
  minKeepRate: number;
  /** Davetine gelip sözünü tuttuğu farklı organizatör sayısı */
  minOrganizers: number;
  /** Aldığı davet sayısı */
  minInvited: number;
};

export const BADGES: readonly BadgeRule[] = [
  {
    key: 'sozune-sadik',
    name: 'Sözüne sadık',
    condition: 'En az 130 puan ve 3 kez "katılıyorum" deyip gelmiş olmak.',
    minScore: 130,
    minKept: 3,
    minKeepRate: 0,
    minOrganizers: 0,
    minInvited: 0,
  },
  {
    key: 'kesin-gelir',
    name: 'Kesin gelir',
    condition: 'En az 180 puan, 8 kez gelmiş olmak ve sözlerinin %90’ını tutmak.',
    minScore: 180,
    minKept: 8,
    minKeepRate: 0.9,
    minOrganizers: 0,
    minInvited: 0,
  },
  {
    key: 'gercek-dost',
    name: 'Gerçek dost',
    condition: 'En az 250 puan ve 5 farklı kişinin davetine gelip sözünü tutmak.',
    minScore: 250,
    minKept: 0,
    minKeepRate: 0,
    minOrganizers: 5,
    minInvited: 0,
  },
  {
    key: 'ortamin-aranani',
    name: 'Ortamın arananı',
    condition: 'En az 300 puan ve 20 davet almış olmak.',
    minScore: 300,
    minKept: 0,
    minKeepRate: 0,
    minOrganizers: 0,
    minInvited: 20,
  },
];

export type PersonStats = {
  score: number;
  /** Davet edildiği etkinlik sayısı (bitmiş + gelecek) */
  invited: number;
  /** Düzenlediği etkinlik sayısı */
  organized: number;
  /** "Katılıyorum" deyip geldi */
  kept: number;
  /** "Katılıyorum" deyip gelmedi */
  broke: number;
  declinedWithExcuse: number;
  declinedNoExcuse: number;
  /** Sözünü tuttuğu farklı organizatör sayısı */
  organizers: number;
  /** geldi / (geldi + gelmedi); hiç söz yoksa 0 */
  keepRate: number;
};

/** Kişinin puanı ve katılım sayıları (kapanmış etkinliklerden; `now` geriye uyumluluk için). */
export function personStats(personId: string, events: readonly KimGeliyoEvent[], now = Date.now()): PersonStats {
  let score: number = SCORE_RULES.start;
  const s = { invited: 0, organized: 0, kept: 0, broke: 0, declinedWithExcuse: 0, declinedNoExcuse: 0 };
  const owners = new Set<string>();
  for (const e of events) {
    if (e.ownerId === personId) s.organized++;
    if (!e.inviteeIds.includes(personId)) continue;
    s.invited++;
    const a = e.attendees?.[personId];
    // Puan ve rozetler yalnızca organizatörün kapattığı etkinliklerden işlenir.
    const done = !!e.closedAt;
    score += attendeeDelta(a, done);
    if (!done || !a) continue;
    if (a.rsvp === 'going' && a.attended === true) {
      s.kept++;
      owners.add(e.ownerId);
    } else if (a.rsvp === 'going' && a.attended === false) s.broke++;
    else if (a.rsvp === 'notGoing') {
      if (a.excuse) s.declinedWithExcuse++;
      else s.declinedNoExcuse++;
    }
  }
  const promised = s.kept + s.broke;
  return { score: Math.max(0, score), ...s, organizers: owners.size, keepRate: promised ? s.kept / promised : 0 };
}

export function hasBadge(b: BadgeRule, s: PersonStats): boolean {
  return (
    s.score >= b.minScore &&
    s.kept >= b.minKept &&
    s.keepRate >= b.minKeepRate &&
    s.organizers >= b.minOrganizers &&
    s.invited >= b.minInvited
  );
}

export function earnedBadges(s: PersonStats): BadgeRule[] {
  return BADGES.filter((b) => hasBadge(b, s));
}

/** Henüz alınmamış ilk rozet (sırayla); hepsi alındıysa null. */
export function nextBadge(s: PersonStats): BadgeRule | null {
  return BADGES.find((b) => !hasBadge(b, s)) ?? null;
}
