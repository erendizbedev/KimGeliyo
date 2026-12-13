/**
 * Sosyal puan ve rozetler (uygulamadaki social-score.ts ve badges.ts ile aynı formül).
 * Puan yalnızca organizatörün kapattığı etkinliklerden işlenir.
 */

export const SCORE_RULES = {
  start: 100,
  /** gelen: etkinlik puanı (reasonPoints) × rozet çarpanı */
  brokePromise: -25,
  declinedWithExcuse: 0,
  declinedNoExcuse: -2,
} as const;

export type BadgeRule = {
  key: string;
  name: string;
  condition: string;
  minScore: number;
  minKept: number;
  minKeepRate: number;
  minOrganizers: number;
  minInvited: number;
};

export const BADGES: readonly BadgeRule[] = [
  { key: 'sozune-sadik', name: 'Sözüne sadık', condition: 'En az 130 puan ve 3 kez "katılıyorum" deyip gelmiş olmak.', minScore: 130, minKept: 3, minKeepRate: 0, minOrganizers: 0, minInvited: 0 },
  { key: 'kesin-gelir', name: 'Kesin gelir', condition: 'En az 180 puan, 8 kez gelmiş olmak ve sözlerinin %90’ını tutmak.', minScore: 180, minKept: 8, minKeepRate: 0.9, minOrganizers: 0, minInvited: 0 },
  { key: 'gercek-dost', name: 'Gerçek dost', condition: 'En az 250 puan ve 5 farklı kişinin davetine gelip sözünü tutmak.', minScore: 250, minKept: 0, minKeepRate: 0, minOrganizers: 5, minInvited: 0 },
  { key: 'ortamin-aranani', name: 'Ortamın arananı', condition: 'En az 300 puan ve 20 davet almış olmak.', minScore: 300, minKept: 0, minKeepRate: 0, minOrganizers: 0, minInvited: 20 },
];

/*
 * Etkinlik puanı (Fambo, 13 Aralık 2026; uygulamadaki src/lib/event-points.ts ile AYNI).
 * Kademe: Evde +10, Dışarıda +15, Hareket/doğa +20, Büyük gün +25 (bilinmeyen = Dışarıda).
 * Gelen katılımcı: puan × o anki en yüksek rozet çarpanı (x1…x2). Ceza çarpılmaz.
 * Organizatör (kapanmış etkinlik, en az 1 gelen): (etkinlik puanı + gelen×2 [en çok 15 kişi]
 *   + katılım bonusu [%90+ → 10, %70+ → 5]) × yoğunluk çarpanı (1–4 x1, 5–9 x2, 10+ x3).
 * Etkinlikler kapanış sırasıyla işlenir; rozet çarpanı o ana kadarki puanla hesaplanır.
 */
const TIERS: readonly [number, readonly string[]][] = [
  [10, ['sohbet', 'ozledim', 'ders', 'toplanti', 'gaming', 'ev-misafirligi', 'oyun-gecesi', 'okey-partisi', 'monopoly', 'yastik-partisi', 'mac-izleme']],
  [15, ['kahve', 'kahvalti', 'aksam-yemegi', 'sinema', 'tiyatro', 'alisveris', 'parti', 'iftar', 'bayramlasma', 'diger', 'date']],
  [20, ['hali-saha', 'spor', 'piknik', 'mangal', 'konser', 'kamp', 'tatil']],
  [25, ['dogum-gunu', 'bebek-ziyareti', 'aile-ziyareti', 'hasta-ziyareti', 'hayirli-olsun', 'ugurlama', 'dugun', 'nisan', 'kina', 'sunnet', 'mezuniyet', 'askerlik', 'cenaze']],
];

export function reasonPoints(reason: string | null | undefined): number {
  return TIERS.find(([, keys]) => !!reason && keys.includes(reason))?.[0] ?? 15;
}

export const BADGE_MULTIPLIERS: Record<string, number> = { 'sozune-sadik': 1.25, 'kesin-gelir': 1.5, 'gercek-dost': 1.75, 'ortamin-aranani': 2 };

export function organizerPoints(reason: string | null | undefined, came: number, promised: number): number {
  if (came <= 0) return 0;
  const rate = promised > 0 ? came / promised : 0;
  const bonus = rate >= 0.9 ? 10 : rate >= 0.7 ? 5 : 0;
  const density = came >= 10 ? 3 : came >= 5 ? 2 : 1;
  return (reasonPoints(reason) + Math.min(came, 15) * 2 + bonus) * density;
}

export type InvitationRow = { owner_id: string; closed: number; rsvp: string; excuse: string | null; attended: number | null; reason?: string | null; closed_at?: number | null };
export type OwnedClosedRow = { reason: string | null; closed_at: number; came: number; promised: number };

export type PersonStats = {
  score: number;
  invited: number;
  organized: number;
  kept: number;
  broke: number;
  declined_with_excuse: number;
  declined_no_excuse: number;
  organizers: number;
  keep_rate: number;
  /** puanın organizatörlükten gelen kısmı */
  organizer_points: number;
};

/** Kapanış sırasıyla: katılımcı puanı (rozet çarpanlı) + organizatör puanı. */
export function computeStats(invitations: readonly InvitationRow[], organized: number, owned: readonly OwnedClosedRow[] = []): PersonStats {
  type Step = { at: number; inv?: InvitationRow; own?: OwnedClosedRow };
  const steps: Step[] = [
    ...invitations.filter((a) => a.closed).map((inv) => ({ at: inv.closed_at ?? 0, inv })),
    ...owned.map((own) => ({ at: own.closed_at, own })),
  ].sort((x, y) => x.at - y.at);
  let score: number = SCORE_RULES.start;
  let organizerTotal = 0;
  const s = { kept: 0, broke: 0, declined_with_excuse: 0, declined_no_excuse: 0 };
  const owners = new Set<string>();
  const snapshot = (): PersonStats => {
    const promised = s.kept + s.broke;
    return {
      score: Math.max(0, score),
      invited: invitations.length,
      organized,
      ...s,
      organizers: owners.size,
      keep_rate: promised ? s.kept / promised : 0,
      organizer_points: organizerTotal,
    };
  };
  for (const { inv: a, own } of steps) {
    if (own) {
      const p = organizerPoints(own.reason, own.came, own.promised);
      score += p;
      organizerTotal += p;
      continue;
    }
    if (!a) continue;
    if (a.rsvp === 'going') {
      if (a.attended === 1) {
        const now = snapshot();
        const mult = BADGES.filter((b) => hasBadge(b, now)).reduce((m, b) => Math.max(m, BADGE_MULTIPLIERS[b.key] ?? 1), 1);
        score += Math.round(reasonPoints(a.reason) * mult);
        s.kept++;
        owners.add(a.owner_id);
      } else if (a.attended === 0) {
        score += SCORE_RULES.brokePromise;
        s.broke++;
      }
    } else if (a.rsvp === 'notGoing') {
      if (a.excuse) {
        score += SCORE_RULES.declinedWithExcuse;
        s.declined_with_excuse++;
      } else {
        score += SCORE_RULES.declinedNoExcuse;
        s.declined_no_excuse++;
      }
    }
    if (score < 0) score = 0;
  }
  return snapshot();
}

function hasBadge(b: BadgeRule, s: PersonStats): boolean {
  return s.score >= b.minScore && s.kept >= b.minKept && s.keep_rate >= b.minKeepRate && s.organizers >= b.minOrganizers && s.invited >= b.minInvited;
}

const badgeJson = (b: BadgeRule) => ({
  key: b.key,
  name: b.name,
  condition: b.condition,
  min_score: b.minScore,
  min_kept: b.minKept,
  min_keep_rate: b.minKeepRate,
  min_organizers: b.minOrganizers,
  min_invited: b.minInvited,
});

/** Tüm rozetleri açık görünen hesaplar (uygulamadaki badges.ts ALL_BADGES_USERNAMES ile aynı). */
export const ALL_BADGES_USERNAMES: readonly string[] = ['kimgeliyo'];

export function hasAllBadgesUsername(username: string | null | undefined): boolean {
  if (!username) return false;
  return ALL_BADGES_USERNAMES.includes(username.trim().replace(/^@+/, '').toLocaleLowerCase('en-US'));
}

export async function statsFor(db: D1Database, userId: string) {
  const invitations = (
    await db
      .prepare(
        `SELECT e.owner_id, (e.closed_at IS NOT NULL) AS closed, i.rsvp, i.excuse, i.attended, e.reason, e.closed_at
         FROM event_invitees i JOIN events e ON e.id = i.event_id WHERE i.user_id = ?`,
      )
      .bind(userId)
      .all<InvitationRow>()
  ).results;
  const organized = (await db.prepare('SELECT COUNT(*) AS n FROM events WHERE owner_id = ?').bind(userId).first<{ n: number }>())?.n ?? 0;
  const owned = (
    await db
      .prepare(
        `SELECT e.reason, e.closed_at,
           (SELECT COUNT(*) FROM event_invitees i WHERE i.event_id = e.id AND i.rsvp = 'going' AND i.attended = 1) AS came,
           (SELECT COUNT(*) FROM event_invitees i WHERE i.event_id = e.id AND i.rsvp = 'going' AND i.attended IS NOT NULL) AS promised
         FROM events e WHERE e.owner_id = ? AND e.closed_at IS NOT NULL`,
      )
      .bind(userId)
      .all<OwnedClosedRow>()
  ).results;
  const stats = computeStats(invitations, organized, owned);
  const user = await db.prepare('SELECT username FROM users WHERE id = ?').bind(userId).first<{ username: string | null }>();
  if (hasAllBadgesUsername(user?.username)) return { stats, badges: BADGES.map(badgeJson), next_badge: null };
  const next = BADGES.find((b) => !hasBadge(b, stats)) ?? null;
  return { stats, badges: BADGES.filter((b) => hasBadge(b, stats)).map(badgeJson), next_badge: next ? badgeJson(next) : null };
}
