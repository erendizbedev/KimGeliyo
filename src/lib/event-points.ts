/**
 * Etkinlik puanı (Fambo, 13 Aralık 2026; tasarım tasarim/puan-hikaye-v1, seçenek A + D + O1 + yoğunluk).
 * Sunucudaki api/src/stats.ts ile AYNI kurallar; biri değişirse öteki de değişir.
 *
 * - Her sebep bir kademededir: Evde +10, Dışarıda +15, Hareket/doğa +20, Büyük gün +25.
 * - "Katılıyorum" deyip gelen, etkinliğin puanını rozet çarpanıyla alır (x1 … x2). Ceza çarpılmaz.
 * - Organizatör: etkinlik puanı + gelen kişi başı +2 (en fazla 15 kişi) + katılım oranı bonusu,
 *   toplam gelen kişi sayısına göre yoğunluk çarpanı (1–4 x1, 5–9 x2, 10+ x3). Kimse gelmezse 0.
 */

export type PointTier = 'evde' | 'disarida' | 'hareket' | 'buyuk';

export const TIER_POINTS: Record<PointTier, number> = { evde: 10, disarida: 15, hareket: 20, buyuk: 25 };
export const TIER_LABELS: Record<PointTier, string> = {
  evde: 'Evde',
  disarida: 'Dışarıda',
  hareket: 'Hareket / doğa',
  buyuk: 'Büyük gün',
};

const TIERS: Record<PointTier, readonly string[]> = {
  evde: ['sohbet', 'ozledim', 'ders', 'toplanti', 'gaming', 'ev-misafirligi', 'oyun-gecesi', 'okey-partisi', 'monopoly', 'yastik-partisi', 'mac-izleme'],
  disarida: ['kahve', 'kahvalti', 'aksam-yemegi', 'sinema', 'tiyatro', 'alisveris', 'parti', 'iftar', 'bayramlasma', 'diger', 'date'],
  hareket: ['hali-saha', 'spor', 'piknik', 'mangal', 'konser', 'kamp', 'tatil'],
  buyuk: ['dogum-gunu', 'bebek-ziyareti', 'aile-ziyareti', 'hasta-ziyareti', 'hayirli-olsun', 'ugurlama', 'dugun', 'nisan', 'kina', 'sunnet', 'mezuniyet', 'askerlik', 'cenaze'],
};

/** Sebebin kademesi; bilinmeyen sebep "Dışarıda" sayılır. */
export function reasonTier(reason: string | null | undefined): PointTier {
  for (const t of Object.keys(TIERS) as PointTier[]) if (reason && TIERS[t].includes(reason)) return t;
  return 'disarida';
}

/** Sebebin gerçekleşme puanı (gelen katılımcının taban puanı). */
export function reasonPoints(reason: string | null | undefined): number {
  return TIER_POINTS[reasonTier(reason)];
}

/** Rozet çarpanı: sahip olunan en yüksek rozet (badges.ts sırası). */
export const BADGE_MULTIPLIERS: Record<string, number> = {
  'sozune-sadik': 1.25,
  'kesin-gelir': 1.5,
  'gercek-dost': 1.75,
  'ortamin-aranani': 2,
};

export function badgeMultiplier(badgeKeys: readonly string[]): number {
  return badgeKeys.reduce((m, k) => Math.max(m, BADGE_MULTIPLIERS[k] ?? 1), 1);
}

export const ORGANIZER_RULES = {
  perAttendee: 2,
  maxCountedAttendees: 15,
  /** [en az oran, bonus] büyükten küçüğe */
  rateBonus: [
    [0.9, 10],
    [0.7, 5],
  ] as const,
  /** [en az gelen kişi, çarpan] büyükten küçüğe */
  density: [
    [10, 3],
    [5, 2],
    [1, 1],
  ] as const,
};

export type OrganizerSummary = {
  eventPoints: number;
  attendeePoints: number;
  rateBonus: number;
  /** söz verenlerin geldiği oran (0-1) */
  rate: number;
  densityMultiplier: number;
  total: number;
};

/** came: "katılıyorum" deyip gelen; promised: "katılıyorum" diyen (gelen + gelmeyen). */
export function organizerPoints(reason: string | null | undefined, came: number, promised: number): OrganizerSummary {
  const eventPoints = reasonPoints(reason);
  const rate = promised > 0 ? came / promised : 0;
  if (came <= 0) return { eventPoints, attendeePoints: 0, rateBonus: 0, rate, densityMultiplier: 0, total: 0 };
  const attendeePoints = Math.min(came, ORGANIZER_RULES.maxCountedAttendees) * ORGANIZER_RULES.perAttendee;
  const rateBonus = ORGANIZER_RULES.rateBonus.find(([min]) => rate >= min)?.[1] ?? 0;
  const densityMultiplier = ORGANIZER_RULES.density.find(([min]) => came >= min)?.[1] ?? 1;
  return { eventPoints, attendeePoints, rateBonus, rate, densityMultiplier, total: (eventPoints + attendeePoints + rateBonus) * densityMultiplier };
}
