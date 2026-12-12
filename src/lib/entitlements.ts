/**
 * Premium yetkileri ve ücretsiz kullanım kuralları (arayüzden bağımsız, test edilebilir).
 *
 * Kurallar (notlar/sonraki-guncelleme.md):
 * - 5.1 Ücretsiz kullanıcı ayda en fazla 2 etkinlik OLUŞTURABİLİR. (Fambo'nun kararı)
 *   Sayılan şey "oluşturma"dır: etkinliği silmek hakkı geri vermez.
 *   Ay, telefonun yerel saatine göre takvim ayıdır; ayın 1'inde sıfırlanır.
 *   NOT: Hesaplar şimdilik yalnızca telefonda durduğu için uygulama silinip yeniden
 *   kurulursa sayaç da sıfırlanır. Sunucu bağlanınca sayaç sunucuda tutulmalı.
 * - 5.2 Katılım ücretsiz; herkes herkesin etkinliğine katılabilir. Yanıt/yoklama hiçbir sınıra bağlı değil.
 * - 4.1 / 4.2 Kilitli sebepler: event-reasons.ts içinde `premium: true`.
 * - 6.2 Deneme hesabı (fambo) Premium sayılır, sınırsız kullanır (Fambo'nun kararı, 11 Aralık 2026).
 *   Proje sahibinin test hesabı "fatih" de aynı şekilde sınırsız Premium (12 Aralık 2026).
 *   Liste: PREMIUM_TEST_USERNAMES. Kayıt cihaza yazılmaz; kullanıcı adı listede olduğu sürece
 *   geçerlidir (setDemoPremium). Yalnızca Premium: demo arkadaşlar ve demo geçmiş sadece fambo'da.
 * - 5.3 Yardımcı etkinlik sorumlusu, 5.5 özel davet kodu: yalnızca veri modelinde yer var,
 *   kurallar Fambo ile konuşulunca yazılacak (PREMIUM_PERKS içinde kapalı).
 */
import { isPremiumReason } from '@/lib/event-reasons';
import type { KeyValueStore } from '@/lib/local-auth-service';
import type { PlanId } from '@/lib/premium';

/** Ücretsiz kullanıcının bir takvim ayında oluşturabileceği etkinlik sayısı. */
export const FREE_MONTHLY_EVENT_LIMIT = 2;

/**
 * Premium ayrıcalıkları ve durumları. `enabled: false` olanlar henüz karar bekliyor;
 * arayüz bunları göstermez, servis bunlara izin vermez.
 */
export const PREMIUM_PERKS = {
  unlimitedEvents: { enabled: true, note: '5.1: ücretsizde ayda 2 etkinlik, Premium sınırsız' },
  lockedReasons: { enabled: true, note: '4.1-4.2: kilitli sebepler (ör. Yastık partisi)' },
  inviteCards: { enabled: true, note: '5.4: kilitli sebeplerde özel davet kartları (tasarımlar taslak)' },
  helperOrganizer: { enabled: false, note: '5.3: konuşma bekliyor' },
  privateInviteCode: { enabled: false, note: '5.5: karar bekliyor ("belki")' },
} as const;

export type PremiumPerk = keyof typeof PREMIUM_PERKS;

export function isPerkEnabled(perk: PremiumPerk): boolean {
  return PREMIUM_PERKS[perk].enabled;
}

/** Ödeme olmadan sınırsız Premium sayılan test hesapları (kullanıcı adı). Demo arkadaş/geçmiş yalnızca fambo'da. */
export const PREMIUM_TEST_USERNAMES: readonly string[] = ['fambo', 'fatih'];

/** Bu kullanıcı adı ödeme olmadan Premium sayılır mı? (büyük/küçük harf ve baştaki @ fark etmez) */
export function isPremiumTestUsername(username: string | null | undefined): boolean {
  if (!username) return false;
  return PREMIUM_TEST_USERNAMES.includes(username.trim().replace(/^@+/, '').toLocaleLowerCase('en-US'));
}

/** Kullanıcının Premium durumu. source: 'store' = mağaza ödemesi, 'demo' = test hesabı (PREMIUM_TEST_USERNAMES), 'none' = ücretsiz. */
export type PremiumStatus = {
  isPremium: boolean;
  plan: PlanId | null;
  /** Premium'un başladığı an (ISO) */
  since: string | null;
  /** Bitiş (ISO). null = süresiz ya da bilinmiyor. Geçmişte kalırsa Premium sayılmaz. */
  expiresAt: string | null;
  source: 'none' | 'store' | 'demo';
};

export const FREE_STATUS: PremiumStatus = { isPremium: false, plan: null, since: null, expiresAt: null, source: 'none' };

/** Test hesaplarının (PREMIUM_TEST_USERNAMES) Premium durumu: süresiz, ödeme yok. */
export const DEMO_STATUS: PremiumStatus = { isPremium: true, plan: null, since: null, expiresAt: null, source: 'demo' };

/** Süresi dolmuşsa ücretsiz sayar. */
export function effectiveStatus(s: PremiumStatus, now = Date.now()): PremiumStatus {
  if (!s.isPremium) return FREE_STATUS;
  if (s.expiresAt && Date.parse(s.expiresAt) <= now) return FREE_STATUS;
  return s;
}

/** Yerel saate göre "YYYY-AA" ay anahtarı. */
export function monthKey(t: number | Date): string {
  const d = typeof t === 'number' ? new Date(t) : t;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Bir sonraki ayın ilk günü, 00:00 (yerel saat): hakkın yenilendiği an. */
export function nextMonthStart(now = Date.now()): Date {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth() + 1, 1, 0, 0, 0, 0);
}

/** Verilen oluşturma zamanlarından bu ay olanların sayısı. */
export function countThisMonth(createdAt: readonly string[], now = Date.now()): number {
  const key = monthKey(now);
  return createdAt.filter((iso) => {
    const t = Date.parse(iso);
    return !Number.isNaN(t) && monthKey(t) === key;
  }).length;
}

export type EventQuota = {
  isPremium: boolean;
  /** null = sınırsız (Premium) */
  limit: number | null;
  used: number;
  /** null = sınırsız */
  remaining: number | null;
  canCreate: boolean;
  /** Hakkın yenileneceği an (ISO) */
  resetsAt: string;
};

export function computeQuota(isPremium: boolean, usedThisMonth: number, now = Date.now()): EventQuota {
  const resetsAt = nextMonthStart(now).toISOString();
  if (isPremium) return { isPremium, limit: null, used: usedThisMonth, remaining: null, canCreate: true, resetsAt };
  const remaining = Math.max(0, FREE_MONTHLY_EVENT_LIMIT - usedThisMonth);
  return { isPremium, limit: FREE_MONTHLY_EVENT_LIMIT, used: usedThisMonth, remaining, canCreate: remaining > 0, resetsAt };
}

/** Sebep bu kullanıcı için kilitli mi? */
export function isReasonLocked(reasonKey: string | null | undefined, isPremium: boolean): boolean {
  return !isPremium && isPremiumReason(reasonKey);
}

export const PREMIUM_REQUIRED_MESSAGE = 'Bu buluşma sebebi Kim Geliyo Premium üyelerine özel.';
export const MONTHLY_LIMIT_MESSAGE = `Bu ay ${FREE_MONTHLY_EVENT_LIMIT} etkinlik hakkını kullandın. Yeni hakkın ayın 1'inde gelir; Premium'da sınır yok.`;

/** Ücretsiz kullanıcı kilitli bir sebeple etkinlik kurmaya çalıştı. */
export class PremiumRequiredError extends Error {
  readonly code = 'premium_required';
  readonly reason: string;
  constructor(reason: string) {
    super(PREMIUM_REQUIRED_MESSAGE);
    this.name = 'PremiumRequiredError';
    this.reason = reason;
  }
}

/** Ücretsiz kullanıcının bu ayki etkinlik hakkı doldu. */
export class MonthlyLimitError extends Error {
  readonly code = 'monthly_limit';
  readonly resetsAt: string;
  constructor(resetsAt: string) {
    super(MONTHLY_LIMIT_MESSAGE);
    this.name = 'MonthlyLimitError';
    this.resetsAt = resetsAt;
  }
}

/** Premium durumunu ve etkinlik oluşturma kaydını tutan servis. */
export interface EntitlementService {
  getStatus(userId: string): Promise<PremiumStatus>;
  /** Ödeme sağlayıcısı başarılı dönünce çağrılır. */
  activate(userId: string, plan: PlanId, expiresAt?: string | null): Promise<PremiumStatus>;
  /** İptal / süre bitimi / iade. */
  deactivate(userId: string): Promise<void>;
  /** Bu ayki etkinlik hakkı. */
  getQuota(userId: string): Promise<EventQuota>;
  /** Etkinlik oluşturmadan önce: izin yoksa PremiumRequiredError / MonthlyLimitError atar. */
  assertCanCreate(userId: string, reasonKey: string): Promise<void>;
  /** Etkinlik oluşturulduktan sonra sayaca yazar (silmek geri almaz). */
  recordCreation(userId: string, at?: string): Promise<void>;
  /** 6.2: test hesabını (PREMIUM_TEST_USERNAMES: fambo, fatih) Premium say / sayma. Cihaza yazılmaz, oturum açılınca çağrılır. */
  setDemoPremium(userId: string, on: boolean): void;
}

const statusKey = (u: string) => `kimgeliyo.premium.${u}`;
const createdKey = (u: string) => `kimgeliyo.created.${u}`;
/** Sayaçta en fazla bu kadar kayıt tutulur (eskiler atılır). */
const MAX_CREATED_LOG = 200;

function parseStatus(raw: string | null): PremiumStatus {
  if (!raw) return FREE_STATUS;
  try {
    const v = JSON.parse(raw) as Partial<PremiumStatus>;
    if (v && v.isPremium === true && (v.plan === 'monthly' || v.plan === 'yearly')) {
      return { isPremium: true, plan: v.plan, since: v.since ?? null, expiresAt: v.expiresAt ?? null, source: 'store' };
    }
  } catch {
    // bozuk kayıt: ücretsiz say
  }
  return FREE_STATUS;
}

function parseCreated(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function createEntitlementService(deps: { store: KeyValueStore; now?: () => number }): EntitlementService {
  const { store } = deps;
  const now = deps.now ?? Date.now;
  const demoUsers = new Set<string>();

  async function status(userId: string) {
    if (demoUsers.has(userId)) return DEMO_STATUS;
    return effectiveStatus(parseStatus(await store.getItem(statusKey(userId))), now());
  }

  async function quota(userId: string) {
    const [s, created] = await Promise.all([status(userId), store.getItem(createdKey(userId)).then(parseCreated)]);
    return computeQuota(s.isPremium, countThisMonth(created, now()), now());
  }

  return {
    getStatus: status,

    async activate(userId, plan, expiresAt = null) {
      const s: PremiumStatus = { isPremium: true, plan, since: new Date(now()).toISOString(), expiresAt, source: 'store' };
      await store.setItem(statusKey(userId), JSON.stringify(s));
      return effectiveStatus(s, now());
    },

    async deactivate(userId) {
      await store.removeItem(statusKey(userId));
    },

    getQuota: quota,

    async assertCanCreate(userId, reasonKey) {
      const q = await quota(userId);
      if (isReasonLocked(reasonKey, q.isPremium)) throw new PremiumRequiredError(reasonKey);
      if (!q.canCreate) throw new MonthlyLimitError(q.resetsAt);
    },

    async recordCreation(userId, at) {
      const list = parseCreated(await store.getItem(createdKey(userId)));
      list.push(at ?? new Date(now()).toISOString());
      await store.setItem(createdKey(userId), JSON.stringify(list.slice(-MAX_CREATED_LOG)));
    },

    setDemoPremium(userId, on) {
      if (on) demoUsers.add(userId);
      else demoUsers.delete(userId);
    },
  };
}
