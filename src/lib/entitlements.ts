/**
 * Premium yetkileri ve ücretsiz kullanım kuralları. Kural ve sayaç SUNUCUDADIR (GET /me/entitlement,
 * api/API.md 6.3); burada yalnızca sunucu cevabını arayüzün kullandığı biçime çeviren saf işlevler var.
 *
 * - 5.1 Ücretsiz kullanıcı ayda en fazla 2 etkinlik OLUŞTURABİLİR (silmek hakkı geri vermez).
 *   Ay sınırı Türkiye saatine göredir; yenilenme anı sunucudan gelir (resets_at).
 * - 5.2 Katılım ücretsiz; yanıt/yoklama hiçbir sınıra bağlı değil.
 * - 4.1 / 4.2 Kilitli sebepler: event-reasons.ts içinde `premium: true` (sunucu da denetler).
 * - 6.2 Test hesapları (fambo, fatih) sunucuda Premium sayılır (source: "test").
 * - 5.3 Yardımcı etkinlik sorumlusu, 5.5 özel davet kodu: yalnızca veri modelinde yer var.
 */
import { formatTrDay } from '@/lib/date-utils';
import { findReason, isPremiumReason } from '@/lib/event-reasons';

/** Ücretsiz kullanıcının bir takvim ayında oluşturabileceği etkinlik sayısı (sunucuyla aynı). */
export const FREE_MONTHLY_EVENT_LIMIT = 2;

/**
 * Premium ayrıcalıkları ve durumları. `enabled: false` olanlar henüz karar bekliyor;
 * arayüz bunları göstermez.
 */
export const PREMIUM_PERKS = {
  // metin Doktor onayı bekliyor
  unlimitedEvents: { enabled: true, note: '5.1: ücretsizde ayda 2 etkinlik; Premium her türden ayda 5 etkinlik (9.18)' },
  lockedReasons: { enabled: true, note: '4.1-4.2: kilitli sebepler (ör. Yastık partisi)' },
  inviteCards: { enabled: true, note: '5.4: kilitli sebeplerde özel davet kartları (tasarımlar taslak)' },
  helperOrganizer: { enabled: false, note: '5.3: konuşma bekliyor' },
  privateInviteCode: { enabled: false, note: '5.5: karar bekliyor ("belki")' },
} as const;

export type PremiumPerk = keyof typeof PREMIUM_PERKS;

export function isPerkEnabled(perk: PremiumPerk): boolean {
  return PREMIUM_PERKS[perk].enabled;
}

/** Kullanıcının Premium durumu. source: 'store' = mağaza ödemesi, 'code' = tek kullanımlık kod, 'test' = test hesabı, 'none' = ücretsiz. */
export type PremiumStatus = {
  isPremium: boolean;
  source: 'none' | 'store' | 'code' | 'test';
};

export const FREE_STATUS: PremiumStatus = { isPremium: false, source: 'none' };

export type EventQuota = {
  isPremium: boolean;
  /** null = aylık toplam sayaç yok (Premium; tür başına ayda 5 sınırı sunucuda, 9.18) */
  limit: number | null;
  used: number;
  /** null = aylık toplam sayaç yok (Premium) */
  remaining: number | null;
  canCreate: boolean;
  /** Hakkın yenileneceği an (unix ms, ayın 1'i 00:00 Türkiye saati) */
  resetsAt: number;
};

/** GET /me/entitlement cevabı. */
export type Entitlement = { premium: PremiumStatus; quota: EventQuota; period: string };

/** Sunucu cevabını doğrular ve çevirir; anlaşılmazsa null. */
export function parseEntitlement(raw: unknown): Entitlement | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.premium !== 'boolean') return null;
  const source = r.source === 'test' || r.source === 'store' || r.source === 'code' ? r.source : 'none';
  const isPremium = r.premium;
  const limit = typeof r.monthly_limit === 'number' && r.monthly_limit >= 0 ? r.monthly_limit : isPremium ? null : FREE_MONTHLY_EVENT_LIMIT;
  const used = typeof r.used_this_month === 'number' && r.used_this_month >= 0 ? r.used_this_month : 0;
  const remaining = isPremium || limit === null ? null : Math.max(0, limit - used);
  const resetsAt = typeof r.resets_at === 'number' ? r.resets_at : 0;
  return {
    premium: { isPremium, source: isPremium ? source : 'none' },
    quota: { isPremium, limit: isPremium ? null : limit, used, remaining, canCreate: remaining === null || remaining > 0, resetsAt },
    period: typeof r.period === 'string' ? r.period : '',
  };
}

/** Sebep bu kullanıcı için kilitli mi? */
export function isReasonLocked(reasonKey: string | null | undefined, isPremium: boolean): boolean {
  return !isPremium && isPremiumReason(reasonKey);
}

export const PREMIUM_REQUIRED_MESSAGE = 'Bu buluşma sebebi ya da davet kartı Kim Geliyo Premium üyelerine özel.';

/** Sunucu "monthly_limit_reached" dönünce (resetsAt: hakkın yenileneceği an). */
export function monthlyLimitMessage(resetsAt?: number): string {
  const when = resetsAt ? formatTrDay(resetsAt) : '';
  return `Bu ay ${FREE_MONTHLY_EVENT_LIMIT} etkinlik hakkını kullandın. Yeni hakkın ${when ? `${when} tarihinde` : "ayın 1'inde"} gelir; Premium'da her türden ayda ${TYPE_MONTHLY_EVENT_LIMIT} etkinlik kurabilirsin.`; // metin Doktor onayı bekliyor
}

/** Herkes için: aynı türden, aynı takvim ayında en fazla bu kadar açık etkinlik (9.18, sunucuyla aynı). */
export const TYPE_MONTHLY_EVENT_LIMIT = 5;

/** 403 type_month_limit_reached {limit, reason, month}. */
export function typeMonthLimitMessage(limit?: number, reasonKey?: string): string {
  const n = typeof limit === 'number' && limit > 0 ? limit : TYPE_MONTHLY_EVENT_LIMIT;
  const label = findReason(reasonKey)?.label;
  const tur = label ? `${label} için` : 'bu tür için';
  return `Bu ay ${tur} ${n} etkinlik sınırına ulaştın. Sonraki ay yine kurabilirsin.`;
}

/** 403 open_event_cap_reached {limit}. */
export function openEventCapMessage(limit?: number): string {
  const n = typeof limit === 'number' && limit > 0 ? limit : 20;
  return `Aynı anda en çok ${n} açık etkinliğin olabilir. Biri bitince yenisini kurabilirsin.`;
}

/** 429 daily_invite_limit_reached {limit, resets_at}. */
export function dailyInviteLimitMessage(limit?: number): string {
  const n = typeof limit === 'number' && limit > 0 ? limit : 50;
  return `Bugün en çok ${n} kişiyi davet edebilirsin. Yarın yeniden dene.`;
}
