import { describe, expect, it } from '@jest/globals';

import { ICONS } from '@/components/kimgeliyo/icon-data';
import { ApiError } from '@/lib/api-client';
import {
  FREE_MONTHLY_EVENT_LIMIT,
  FREE_STATUS,
  isPerkEnabled,
  isReasonLocked,
  monthlyLimitMessage,
  parseEntitlement,
  PREMIUM_REQUIRED_MESSAGE,
} from '@/lib/entitlements';
import { errorToMessage } from '@/lib/errors';
import { EVENT_REASONS, findReason, isPremiumReason, PREMIUM_REASON_KEYS } from '@/lib/event-reasons';
import { cardsForReason, INVITE_CARD_TEMPLATES, isCardForReason, renderCard } from '@/lib/invite-cards';

// 1 Ocak 2027 00:00 Türkiye saati
const RESETS = Date.parse('2026-12-31T21:00:00Z');

describe('kilitli sebepler (4.1, 4.2)', () => {
  it('Yastık partisi listede, Premium kilitli ve ikonu var', () => {
    const r = findReason('yastik-partisi');
    expect(r).toMatchObject({ label: 'Yastık partisi', premium: true });
    expect(r!.icon in ICONS).toBe(true);
    expect(isPremiumReason('yastik-partisi')).toBe(true);
    expect(PREMIUM_REASON_KEYS).toContain('yastik-partisi');
  });

  it('karar bekleyenler eklenmedi: Balo ve Kitap okuma yok (4.4, 4.5)', () => {
    expect(findReason('balo')).toBeUndefined();
    expect(findReason('kitap-okuma')).toBeUndefined();
  });

  it('ücretsizde kilitli, Premium\'da açık; normal sebepler herkese açık', () => {
    expect(isReasonLocked('yastik-partisi', false)).toBe(true);
    expect(isReasonLocked('yastik-partisi', true)).toBe(false);
    expect(isReasonLocked('kahve', false)).toBe(false);
    expect(isReasonLocked('olmayan', false)).toBe(false);
  });

  it('kilitli sebepler: Okey, Monopoly, Gaming, Date, Yastık partisi (4.3, 13 Aralık)', () => {
    expect(EVENT_REASONS.filter((r) => r.premium).map((r) => r.key)).toEqual(['okey-partisi', 'monopoly', 'gaming', 'date', 'yastik-partisi']);
  });
});

describe('aylık hak ve Premium sunucudan (GET /me/entitlement)', () => {
  it('ücretsiz: ayda 2, kalan hak hesaplanır', () => {
    const e = parseEntitlement({ premium: false, source: 'none', monthly_limit: 2, used_this_month: 1, period: '2026-12', resets_at: RESETS })!;
    expect(e.premium).toEqual(FREE_STATUS);
    expect(e.quota).toEqual({ isPremium: false, limit: 2, used: 1, remaining: 1, canCreate: true, resetsAt: RESETS });
    expect(e.period).toBe('2026-12');
  });
  it('hak dolunca oluşturamaz; fazla kullanım eksiye düşmez', () => {
    expect(parseEntitlement({ premium: false, monthly_limit: 2, used_this_month: 2, resets_at: RESETS })!.quota).toMatchObject({ remaining: 0, canCreate: false });
    expect(parseEntitlement({ premium: false, monthly_limit: 2, used_this_month: 5, resets_at: RESETS })!.quota.remaining).toBe(0);
  });
  it('Premium: sınırsız, kaynağıyla (test hesabı ya da mağaza)', () => {
    const t = parseEntitlement({ premium: true, source: 'test', monthly_limit: null, used_this_month: 7, period: '2026-12', resets_at: RESETS })!;
    expect(t.premium).toEqual({ isPremium: true, source: 'test' });
    expect(t.quota).toMatchObject({ isPremium: true, limit: null, remaining: null, canCreate: true, used: 7 });
    expect(parseEntitlement({ premium: true, source: 'store', monthly_limit: null })!.premium.source).toBe('store');
  });
  it('eksik alanlar güvenli değerle dolar; ücretsizde kaynak none', () => {
    const e = parseEntitlement({ premium: false, source: 'test' })!;
    expect(e.premium.source).toBe('none');
    expect(e.quota).toMatchObject({ limit: FREE_MONTHLY_EVENT_LIMIT, used: 0, remaining: 2, resetsAt: 0 });
    expect(parseEntitlement({ premium: true, source: 'bilinmez' })!.premium.source).toBe('none');
  });
  it('anlaşılmayan cevap null', () => {
    expect(parseEntitlement(null)).toBeNull();
    expect(parseEntitlement({})).toBeNull();
    expect(parseEntitlement({ premium: 'evet' })).toBeNull();
  });
  it('hak dolu metni yenilenme gününü Türkçe yazar', () => {
    expect(monthlyLimitMessage(RESETS)).toBe("Bu ay 2 etkinlik hakkını kullandın. Yeni hakkın 1 Ocak tarihinde gelir; Premium'da sınır yok.");
    expect(monthlyLimitMessage()).toContain("ayın 1'inde");
    expect(errorToMessage(new ApiError('monthly_limit_reached', { resetsAt: RESETS }))).toContain('1 Ocak');
    expect(errorToMessage(new ApiError('premium_required'))).toBe(PREMIUM_REQUIRED_MESSAGE);
  });
  it('karar bekleyen ayrıcalıklar kapalı (5.3, 5.5)', () => {
    expect(isPerkEnabled('helperOrganizer')).toBe(false);
    expect(isPerkEnabled('privateInviteCode')).toBe(false);
    expect(isPerkEnabled('unlimitedEvents')).toBe(true);
    expect(isPerkEnabled('lockedReasons')).toBe(true);
    expect(isPerkEnabled('inviteCards')).toBe(true);
  });
});

describe('Premium davet kartları (5.4)', () => {
  it('Yastık partisinde 3-4 kart var, kimlikler tekil, ikonları var, hepsi taslak', () => {
    const cards = cardsForReason('yastik-partisi');
    expect(cards.length).toBeGreaterThanOrEqual(3);
    expect(cards.length).toBeLessThanOrEqual(4);
    expect(new Set(INVITE_CARD_TEMPLATES.map((c) => c.id)).size).toBe(INVITE_CARD_TEMPLATES.length);
    for (const c of INVITE_CARD_TEMPLATES) {
      expect(c.icon in ICONS).toBe(true);
      expect(findReason(c.reasonKey)).toBeDefined();
    }
    expect(cards.every((c) => c.draft)).toBe(true);
    expect(cardsForReason('toplanti')).toEqual([]);
    expect(cardsForReason(null)).toEqual([]);
  });

  it('davetlinin adı karta yazılır', () => {
    const t = cardsForReason('yastik-partisi')[0];
    const c = renderCard(t, { guestName: ' Ayşe ', hostName: 'Fatih', title: '', when: 'Cumartesi 21:00' });
    expect(c.greeting).toContain('Ayşe');
    expect(c.greeting).not.toContain('{ad}');
    expect(c.title).toBe('Yastık partisi');
    expect(c.signature).toBe('Sevgilerle, Fatih');
    expect(renderCard(t, { guestName: '', hostName: '', title: 'X', when: '' }).greeting).toContain('Davetli');
  });

  it.each([
    ['nisan', 'nisan-sampanya'],
    ['mezuniyet', 'mezuniyet-kep'],
    ['dogum-gunu', 'dogum-konfeti'],
    ['kahvalti', 'kahvalti-cay'],
    ['hali-saha', 'hali-saha-isik'],
    ['sinema', 'sinema-perde'],
    ['dugun', 'dugun-fildisi'],
    ['kina', 'kina-bordo'],
    ['kahve', 'kahve-fincan'],
    ['konser', 'konser-sahne'],
    ['kamp', 'kamp-yildiz'],
    ['oyun-gecesi', 'oyun-zar'],
  ])('%s türünün özel kartı var ve kilitsiz türde kalır', (reason, id) => {
    const [card] = cardsForReason(reason);
    expect(card).toMatchObject({ id, reasonKey: reason, draft: false });
    expect(isCardForReason(id, reason)).toBe(true);
    expect(isCardForReason(id, 'yastik-partisi')).toBe(false);
    expect(isPremiumReason(reason)).toBe(false);
    const c = renderCard(card, { guestName: 'Ayşe', hostName: 'Fatih', title: '', when: 'Cumartesi 20:00', place: 'Moda' });
    expect(c.greeting + c.line).not.toContain('{ad}');
    expect(c.title).toBe(findReason(reason)!.label);
    expect(c.signature).toBe(card.tasarim ? 'Fatih seni bekliyor' : 'Sevgilerle, Fatih');
  });

  it('onaylı 10 kartın çizimi ve yazı tipi depoda, yazı tipi app.json ile gömülü', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as { existsSync(p: string): boolean; readFileSync(p: string, e: string): string };
    const app = fs.readFileSync(`${process.cwd()}/app.json`, 'utf8');
    const ozel = INVITE_CARD_TEMPLATES.flatMap((c) => (c.tasarim ? [c.tasarim] : []));
    expect(ozel).toHaveLength(10);
    for (const t of ozel) {
      expect(fs.existsSync(`${process.cwd()}/assets/images/davet-kartlari/${t.gorsel}.webp`)).toBe(true);
      expect(fs.existsSync(`${process.cwd()}/assets/fonts/${t.yaziTipi}.ttf`)).toBe(true);
      expect(app).toContain(`./assets/fonts/${t.yaziTipi}.ttf`);
    }
  });

  it('yeni kart renkleri okunur: metin ve vurgu zeminle en az 4.5:1', () => {
    const lum = (h: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    for (const c of INVITE_CARD_TEMPLATES.filter((t) => !t.draft)) {
      expect(ratio(c.colors.ink, c.colors.background)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(c.colors.accent, c.colors.background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('özel kartlı yeni sebepler ücretsizde kilitli değil', () => {
    for (const r of ['nisan', 'dugun', 'kina', 'dogum-gunu', 'mezuniyet']) expect(isReasonLocked(r, false)).toBe(false);
  });

  it('kart-sebep eşleşmesi', () => {
    expect(isCardForReason('yastik-pamuk', 'yastik-partisi')).toBe(true);
    expect(isCardForReason('yastik-pamuk', 'kahve')).toBe(false);
    expect(isCardForReason('yok', 'yastik-partisi')).toBe(false);
    expect(isCardForReason(null, 'yastik-partisi')).toBe(false);
  });
});
