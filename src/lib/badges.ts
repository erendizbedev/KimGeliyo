/**
 * Sosyal puan rozetleri. Puan ve kazanılan rozetler SUNUCUDA hesaplanır (GET /me/stats,
 * GET /users/:id/stats); buradaki liste yalnızca "Tüm rozetler" ekranındaki katalogdur ve
 * sunucudakiyle aynı eşikleri gösterir. Rozet, TÜM koşullar sağlanınca verilir; puan düşünce gider.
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
  /** Kurduğu etkinlik sayısı */
  minOrganized: number;
};

export const BADGES: readonly BadgeRule[] = [
  {
    key: 'sozune-sadik',
    name: 'Sözüne Sadık',
    condition: 'En az 130 puan ve 3 kez "katılıyorum" deyip gelmiş olmak.',
    minScore: 130,
    minKept: 3,
    minKeepRate: 0,
    minOrganizers: 0,
    minInvited: 0,
    minOrganized: 0,
  },
  {
    key: 'kesin-gelir',
    name: 'Kesin Gelir',
    condition: 'En az 180 puan, 8 kez gelmiş olmak ve sözlerinin %90’ını tutmak.',
    minScore: 180,
    minKept: 8,
    minKeepRate: 0.9,
    minOrganizers: 0,
    minInvited: 0,
    minOrganized: 0,
  },
  {
    key: 'gercek-dost',
    name: 'Gerçek Dost',
    condition: 'En az 250 puan ve 5 farklı kişinin davetine gelip sözünü tutmak.',
    minScore: 250,
    minKept: 0,
    minKeepRate: 0,
    minOrganizers: 5,
    minInvited: 0,
    minOrganized: 0,
  },
  {
    key: 'ortamin-aranani',
    name: 'Ortamın Arananı',
    condition: 'En az 300 puan ve 20 davet almış olmak.',
    minScore: 300,
    minKept: 0,
    minKeepRate: 0,
    minOrganizers: 0,
    minInvited: 20,
    minOrganized: 0,
  },
  {
    key: 'organizator',
    name: 'Organizatör',
    condition: 'En az 100 etkinlik kurmuş olmak.',
    minScore: 0,
    minKept: 0,
    minKeepRate: 0,
    minOrganizers: 0,
    minInvited: 0,
    minOrganized: 100,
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

/** Bakılan kişinin istatistiği, kazandığı rozetler ve sıradaki rozet (sunucudan, api/API.md 6.4). */
export type StatsView = { stats: PersonStats; badges: BadgeRule[]; nextBadge: BadgeRule | null };

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

/** Her kelimenin baş harfini Türkçe kurala göre büyütür ("sözüne sadık" → "Sözüne Sadık", i→İ). */
export function basHarfBuyuk(ad: string): string {
  return ad.replace(/(^|\s)(\S)/gu, (_, b: string, h: string) => b + h.toLocaleUpperCase('tr-TR'));
}

/** Sunucunun Badge nesnesi → BadgeRule; bozuksa null. */
export function parseBadge(raw: unknown): BadgeRule | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.key !== 'string' || !r.key) return null;
  const known = BADGES.find((b) => b.key === r.key);
  return {
    key: r.key,
    name: known?.name ?? (typeof r.name === 'string' && r.name ? basHarfBuyuk(r.name) : r.key),
    condition: typeof r.condition === 'string' ? r.condition : (known?.condition ?? ''),
    minScore: num(r.min_score),
    minKept: num(r.min_kept),
    minKeepRate: num(r.min_keep_rate),
    minOrganizers: num(r.min_organizers),
    minInvited: num(r.min_invited),
    minOrganized: num(r.min_organized),
  };
}

/** Sunucunun { stats, badges, next_badge } cevabı → StatsView. */
export function parseStatsView(raw: unknown): StatsView | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const s = r.stats && typeof r.stats === 'object' ? (r.stats as Record<string, unknown>) : null;
  if (!s) return null;
  return {
    stats: {
      score: num(s.score),
      invited: num(s.invited),
      organized: num(s.organized),
      kept: num(s.kept),
      broke: num(s.broke),
      declinedWithExcuse: num(s.declined_with_excuse),
      declinedNoExcuse: num(s.declined_no_excuse),
      organizers: num(s.organizers),
      keepRate: Math.min(1, num(s.keep_rate)),
    },
    badges: Array.isArray(r.badges) ? r.badges.map(parseBadge).filter((b): b is BadgeRule => !!b) : [],
    nextBadge: parseBadge(r.next_badge),
  };
}

/**
 * Resmî vitrin hesapları: sunucu ne derse desin TÜM rozetler açık görünür (kullanıcı adı,
 * büyük/küçük harf fark etmez). Premium test hesapları (api/src/premium.ts) gibi kullanıcı adıyla.
 */
export const ALL_BADGES_USERNAMES: readonly string[] = ['kimgeliyo'];

export function hasAllBadges(username: string | null | undefined): boolean {
  return !!username && ALL_BADGES_USERNAMES.includes(username.trim().replace(/^@/, '').toLowerCase());
}

/** Vitrin hesabıysa rozetleri tüm katalogla değiştirir (sıradaki rozet yok); değilse olduğu gibi. */
export function withAllBadges(view: StatsView | null, username: string | null | undefined): StatsView | null {
  if (!view || !hasAllBadges(username)) return view;
  const extra = view.badges.filter((b) => !BADGES.some((x) => x.key === b.key));
  return { ...view, badges: [...BADGES, ...extra], nextBadge: null };
}
