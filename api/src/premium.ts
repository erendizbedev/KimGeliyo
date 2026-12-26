/**
 * Premium ve ücretsiz kullanım kuralları (uygulamadaki entitlements.ts, event-reasons.ts ve
 * invite-cards.ts ile aynı). Sunucu artık yetkilidir: kilitli sebepler, davet kartları ve aylık
 * etkinlik hakkı burada denetlenir.
 */

/** Ücretsiz kullanıcının bir takvim ayında (Türkiye saati) oluşturabileceği etkinlik sayısı. */
export const FREE_MONTHLY_EVENT_LIMIT = 2;

/** Ödeme olmadan sınırsız Premium sayılan test hesapları (kullanıcı adı, büyük/küçük harf fark etmez). */
export const PREMIUM_TEST_USERNAMES: readonly string[] = ['fambo', 'fatih', 'kimgeliyo'];

/** Buluşma sebepleri (event-reasons.ts EVENT_REASONS anahtarları, aynı sırayla). */
export const EVENT_REASONS: readonly { key: string; label: string; premium?: true }[] = [
  { key: 'dogum-gunu', label: 'Doğum günü' },
  { key: 'aksam-yemegi', label: 'Akşam yemeği' },
  { key: 'kahve', label: 'Kahve buluşması' },
  { key: 'kahvalti', label: 'Kahvaltı' },
  { key: 'hali-saha', label: 'Halı saha' },
  { key: 'konser', label: 'Konser' },
  { key: 'sohbet', label: 'Sohbet muhabbet' },
  { key: 'ozledim', label: 'Özledim' },
  { key: 'ev-misafirligi', label: 'Ev misafirliği' },
  { key: 'bebek-ziyareti', label: 'Bebek ziyareti' },
  { key: 'aile-ziyareti', label: 'Aile ziyareti' },
  { key: 'dugun', label: 'Düğün' },
  { key: 'nisan', label: 'Nişan' },
  { key: 'kina', label: 'Kına gecesi' },
  { key: 'sunnet', label: 'Sünnet düğünü' },
  { key: 'askerlik', label: 'Askerlik uğurlaması' },
  { key: 'hasta-ziyareti', label: 'Hasta ziyareti' },
  { key: 'hayirli-olsun', label: 'Yeni ev, hayırlı olsun' },
  { key: 'mezuniyet', label: 'Mezuniyet' },
  { key: 'sinema', label: 'Sinema' },
  { key: 'piknik', label: 'Piknik' },
  { key: 'kamp', label: 'Kamp' },
  { key: 'tatil', label: 'Tatil' },
  { key: 'tiyatro', label: 'Tiyatro' },
  { key: 'mangal', label: 'Mangal' },
  { key: 'alisveris', label: 'Alışveriş' },
  { key: 'mac-izleme', label: 'Maç izleme' },
  { key: 'oyun-gecesi', label: 'Oyun gecesi' },
  { key: 'spor', label: 'Spor / yürüyüş' },
  { key: 'ders', label: 'Ders çalışma' },
  { key: 'iftar', label: 'İftar' },
  { key: 'bayramlasma', label: 'Bayramlaşma' },
  { key: 'ugurlama', label: 'Uğurlama / karşılama' },
  { key: 'parti', label: 'Parti' },
  { key: 'okey-partisi', label: 'Okey partisi', premium: true },
  { key: 'monopoly', label: 'Monopoly', premium: true },
  { key: 'gaming', label: 'Gaming / YouTube', premium: true },
  { key: 'date', label: 'Date', premium: true },
  { key: 'yastik-partisi', label: 'Yastık partisi', premium: true },
  { key: 'toplanti', label: 'Toplantı' },
  { key: 'diger', label: 'Diğer' },
  { key: 'cenaze', label: 'Cenaze merasimi' },
];

export function findReason(key: unknown) {
  return typeof key === 'string' ? EVENT_REASONS.find((r) => r.key === key) : undefined;
}

/** Premium davet kartları (invite-cards.ts INVITE_CARD_TEMPLATES: kimlik → sebep). */
export const INVITE_CARDS: readonly { id: string; reasonKey: string }[] = [
  { id: 'yastik-gece-yarisi', reasonKey: 'yastik-partisi' },
  { id: 'yastik-pamuk', reasonKey: 'yastik-partisi' },
  { id: 'yastik-kavga', reasonKey: 'yastik-partisi' },
  { id: 'yastik-film-gecesi', reasonKey: 'yastik-partisi' },
  { id: 'nisan-sampanya', reasonKey: 'nisan' },
  { id: 'dugun-fildisi', reasonKey: 'dugun' },
  { id: 'kina-bordo', reasonKey: 'kina' },
  { id: 'dogum-konfeti', reasonKey: 'dogum-gunu' },
  { id: 'mezuniyet-kep', reasonKey: 'mezuniyet' },
  { id: 'kahvalti-cay', reasonKey: 'kahvalti' },
  { id: 'hali-saha-isik', reasonKey: 'hali-saha' },
  { id: 'sinema-perde', reasonKey: 'sinema' },
  { id: 'kahve-fincan', reasonKey: 'kahve' },
  { id: 'konser-sahne', reasonKey: 'konser' },
  { id: 'kamp-yildiz', reasonKey: 'kamp' },
  { id: 'oyun-zar', reasonKey: 'oyun-gecesi' },
];

export function isCardForReason(cardId: string, reasonKey: string): boolean {
  return INVITE_CARDS.some((c) => c.id === cardId && c.reasonKey === reasonKey);
}

export function isPremiumTestUsername(username: string | null | undefined): boolean {
  if (!username) return false;
  return PREMIUM_TEST_USERNAMES.includes(username.trim().replace(/^@+/, '').toLocaleLowerCase('en-US'));
}

/** Türkiye saati (Europe/Istanbul, 2016'dan beri sabit UTC+3). */
export const TR_OFFSET_MS = 3 * 60 * 60_000;

/** Türkiye saatine göre "YYYY-AA" ay anahtarı. */
export function periodOf(t: number): string {
  return new Date(t + TR_OFFSET_MS).toISOString().slice(0, 7);
}

/** Bir sonraki ayın 1'i, 00:00 Türkiye saati (unix ms): hakkın yenilendiği an. */
export function nextPeriodStart(t: number): number {
  const d = new Date(t + TR_OFFSET_MS);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - TR_OFFSET_MS;
}

export type PremiumSource = 'test' | 'store' | 'code' | 'none';

/** SQL koşulu: kişinin süresi geçmemiş Premium hakkı var (test adları için isPremiumTestUsername'e de bakılır). */
export const hasEntitlement = (user: string, t: string) =>
  `EXISTS (SELECT 1 FROM entitlements WHERE user_id = ${user} AND (expires_at IS NULL OR expires_at > ${t}))`;

export async function premiumStatus(db: D1Database, user: { id: string; username: string }, t: number): Promise<{ premium: boolean; source: PremiumSource }> {
  if (isPremiumTestUsername(user.username)) return { premium: true, source: 'test' };
  const row = await db
    .prepare('SELECT plan FROM entitlements WHERE user_id = ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY plan = ? LIMIT 1')
    .bind(user.id, t, 'kod')
    .first<{ plan: string }>();
  if (!row) return { premium: false, source: 'none' };
  return { premium: true, source: row.plan === 'kod' ? 'code' : 'store' };
}

export async function usedThisPeriod(db: D1Database, userId: string, period: string): Promise<number> {
  const row = await db.prepare('SELECT used FROM event_quota WHERE user_id = ? AND period = ?').bind(userId, period).first<{ used: number }>();
  return row?.used ?? 0;
}

/**
 * Aylık hakkı ayırır (oluşturma sayılır; silmek geri vermez). limit null ise sınırsız.
 * false: hak dolmuş. Koşullu güncelleme aynı anda iki isteğin sınırı aşmasını önler.
 */
export async function reserveQuota(db: D1Database, userId: string, period: string, limit: number | null): Promise<boolean> {
  const res = await db
    .prepare(
      `INSERT INTO event_quota (user_id, period, used) VALUES (?1, ?2, 1)
       ON CONFLICT(user_id, period) DO UPDATE SET used = used + 1 WHERE ?3 IS NULL OR used < ?3`,
    )
    .bind(userId, period, limit)
    .run();
  return res.meta.changes > 0;
}
