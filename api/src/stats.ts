/**
 * Sosyal puan ve rozetler (uygulamadaki social-score.ts ve badges.ts ile aynı formül).
 * Puan yalnızca organizatörün kapattığı etkinliklerden işlenir.
 */

export const SCORE_RULES = {
  start: 100,
  keptPromise: 10,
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

export type InvitationRow = { owner_id: string; closed: number; rsvp: string; excuse: string | null; attended: number | null };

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
};

/** personStats (badges.ts) ile aynı: davetler ve düzenlenen etkinlik sayısından. */
export function computeStats(invitations: readonly InvitationRow[], organized: number): PersonStats {
  let score: number = SCORE_RULES.start;
  const s = { kept: 0, broke: 0, declined_with_excuse: 0, declined_no_excuse: 0 };
  const owners = new Set<string>();
  for (const a of invitations) {
    if (!a.closed) continue;
    if (a.rsvp === 'going') {
      if (a.attended === 1) {
        score += SCORE_RULES.keptPromise;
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
  }
  const promised = s.kept + s.broke;
  return {
    score: Math.max(0, score),
    invited: invitations.length,
    organized,
    ...s,
    organizers: owners.size,
    keep_rate: promised ? s.kept / promised : 0,
  };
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

export async function statsFor(db: D1Database, userId: string) {
  const invitations = (
    await db
      .prepare(
        `SELECT e.owner_id, (e.closed_at IS NOT NULL) AS closed, i.rsvp, i.excuse, i.attended
         FROM event_invitees i JOIN events e ON e.id = i.event_id WHERE i.user_id = ?`,
      )
      .bind(userId)
      .all<InvitationRow>()
  ).results;
  const organized = (await db.prepare('SELECT COUNT(*) AS n FROM events WHERE owner_id = ?').bind(userId).first<{ n: number }>())?.n ?? 0;
  const stats = computeStats(invitations, organized);
  const next = BADGES.find((b) => !hasBadge(b, stats)) ?? null;
  return { stats, badges: BADGES.filter((b) => hasBadge(b, stats)).map(badgeJson), next_badge: next ? badgeJson(next) : null };
}
