import { describe, expect, it } from '@jest/globals';

import { ICONS } from '@/components/kimgeliyo/icon-data';
import {
  computeQuota,
  countThisMonth,
  createEntitlementService,
  effectiveStatus,
  FREE_MONTHLY_EVENT_LIMIT,
  isPerkEnabled,
  isPremiumTestUsername,
  isReasonLocked,
  monthKey,
  MonthlyLimitError,
  nextMonthStart,
  PREMIUM_TEST_USERNAMES,
  PremiumRequiredError,
} from '@/lib/entitlements';
import { errorToMessage } from '@/lib/errors';
import { EVENT_REASONS, findReason, isPremiumReason, PREMIUM_REASON_KEYS } from '@/lib/event-reasons';
import { cardShareText, cardsForReason, INVITE_CARD_TEMPLATES, isCardForReason, renderCard } from '@/lib/invite-cards';
import { DEMO_FRIENDS } from '@/lib/demo-friends';
import { createKimGeliyoService, isDemoAccount, type NewEventInput } from '@/lib/kimgeliyo-service';
import type { KeyValueStore } from '@/lib/local-auth-service';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      data.set(k, v);
    },
    removeItem: async (k) => {
      data.delete(k);
    },
  };
}

// Yerel saatle ayın ortası: saat dilimi farkı ay değiştirmesin.
const MID_DEC = new Date(2026, 11, 15, 12, 0).getTime();

function make(start = MID_DEC) {
  let now = start;
  let n = 0;
  const store = memoryStore();
  const ent = createEntitlementService({ store, now: () => now });
  const svc = createKimGeliyoService({ store, newId: () => `id${++n}`, now: () => now, entitlements: ent });
  return { ent, svc, store, setNow: (t: number) => (now = t) };
}

const input = (over: Partial<NewEventInput> = {}): NewEventInput => ({
  reason: 'kahve',
  title: '',
  startsAt: new Date(MID_DEC + 3 * 86_400_000).toISOString(),
  inviteeIds: ['demo-01'],
  location: null,
  details: '',
  notes: '',
  ...over,
});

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

  it('eski sebeplerin hiçbiri kendiliğinden kilitlenmedi (4.3 karar bekliyor)', () => {
    expect(EVENT_REASONS.filter((r) => r.premium).map((r) => r.key)).toEqual(['yastik-partisi']);
  });
});

describe('aylık hak (5.1)', () => {
  it('ay anahtarı ve yenilenme anı yerel saate göre', () => {
    expect(monthKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12');
    expect(monthKey(new Date(2027, 0, 1, 0, 0))).toBe('2027-01');
    expect(nextMonthStart(new Date(2026, 11, 15).getTime()).getTime()).toBe(new Date(2027, 0, 1).getTime());
  });

  it('yalnızca bu ayki oluşturmalar sayılır', () => {
    const list = [new Date(2026, 10, 30, 12).toISOString(), new Date(2026, 11, 1, 9).toISOString(), 'bozuk'];
    expect(countThisMonth(list, MID_DEC)).toBe(1);
  });

  it('ücretsiz: ayda 2; Premium: sınırsız', () => {
    expect(FREE_MONTHLY_EVENT_LIMIT).toBe(2);
    expect(computeQuota(false, 0, MID_DEC)).toMatchObject({ limit: 2, remaining: 2, canCreate: true });
    expect(computeQuota(false, 2, MID_DEC)).toMatchObject({ remaining: 0, canCreate: false });
    expect(computeQuota(true, 50, MID_DEC)).toMatchObject({ limit: null, remaining: null, canCreate: true });
  });

  it('ücretsiz kullanıcı 3. etkinliği kuramaz; silmek hakkı geri vermez', async () => {
    const { svc, ent } = make();
    const a = await svc.createEvent('u1', input());
    await svc.createEvent('u1', input());
    await expect(svc.createEvent('u1', input())).rejects.toBeInstanceOf(MonthlyLimitError);
    await svc.deleteEvent('u1', a.id);
    await expect(svc.createEvent('u1', input())).rejects.toBeInstanceOf(MonthlyLimitError);
    expect(await ent.getQuota('u1')).toMatchObject({ used: 2, remaining: 0, canCreate: false });
  });

  it('yeni ayda hak yenilenir', async () => {
    const { svc, setNow } = make();
    await svc.createEvent('u1', input());
    await svc.createEvent('u1', input());
    const jan = new Date(2027, 0, 2, 12).getTime();
    setNow(jan);
    await expect(svc.createEvent('u1', input({ startsAt: new Date(jan + 86_400_000).toISOString() }))).resolves.toMatchObject({ ownerId: 'u1' });
  });

  it('hak kişiye özel: başka hesabı etkilemez', async () => {
    const { svc } = make();
    await svc.createEvent('u1', input());
    await svc.createEvent('u1', input());
    await expect(svc.createEvent('u2', input())).resolves.toMatchObject({ ownerId: 'u2' });
  });

  it('Premium kullanıcı sınırsız kurar', async () => {
    const { svc, ent } = make();
    await ent.activate('u1', 'monthly');
    for (let i = 0; i < 5; i++) await svc.createEvent('u1', input());
    expect((await svc.listEvents('u1')).length).toBe(5);
  });

  it('hata metni Türkçe ve kullanıcıya gösterilir', () => {
    expect(errorToMessage(new MonthlyLimitError('x'))).toMatch(/Bu ay 2 etkinlik hakkını kullandın/);
    expect(errorToMessage(new PremiumRequiredError('yastik-partisi'))).toMatch(/Premium/);
  });
});

describe('katılım ücretsiz (5.2)', () => {
  it('hak dolsa da davetlilerin yanıtı ve yoklama çalışır', async () => {
    const { svc } = make();
    const ev = await svc.createEvent('u1', input());
    await svc.createEvent('u1', input());
    await expect(svc.setRsvp('u1', ev.id, 'demo-01', 'going')).resolves.toMatchObject({
      attendees: { 'demo-01': { rsvp: 'going' } },
    });
  });
});

describe('Premium durumu', () => {
  it('ücretsiz başlar, açılır, kapanır', async () => {
    const { ent } = make();
    expect((await ent.getStatus('u1')).isPremium).toBe(false);
    await ent.activate('u1', 'yearly');
    expect(await ent.getStatus('u1')).toMatchObject({ isPremium: true, plan: 'yearly', source: 'store' });
    await ent.deactivate('u1');
    expect((await ent.getStatus('u1')).isPremium).toBe(false);
  });

  it('süresi dolan Premium ücretsiz sayılır', async () => {
    const { ent, setNow } = make();
    await ent.activate('u1', 'monthly', new Date(MID_DEC + 1000).toISOString());
    expect((await ent.getStatus('u1')).isPremium).toBe(true);
    setNow(MID_DEC + 2000);
    expect((await ent.getStatus('u1')).isPremium).toBe(false);
    expect(effectiveStatus({ isPremium: true, plan: 'monthly', since: null, expiresAt: null, source: 'store' }).isPremium).toBe(true);
  });

  it('bozuk kayıt ücretsiz sayılır', async () => {
    const { ent, store } = make();
    store.data.set('kimgeliyo.premium.u1', '{bozuk');
    expect((await ent.getStatus('u1')).isPremium).toBe(false);
    store.data.set('kimgeliyo.premium.u1', JSON.stringify({ isPremium: true, plan: 'sahte' }));
    expect((await ent.getStatus('u1')).isPremium).toBe(false);
  });

  it('karar bekleyen ayrıcalıklar kapalı (5.3, 5.5)', () => {
    expect(isPerkEnabled('helperOrganizer')).toBe(false);
    expect(isPerkEnabled('privateInviteCode')).toBe(false);
    expect(isPerkEnabled('unlimitedEvents')).toBe(true);
    expect(isPerkEnabled('lockedReasons')).toBe(true);
    expect(isPerkEnabled('inviteCards')).toBe(true);
  });
});

describe('kilitli sebeple etkinlik', () => {
  it('ücretsiz kullanıcı Yastık partisi kuramaz ve hakkı yanmaz', async () => {
    const { svc, ent } = make();
    await expect(svc.createEvent('u1', input({ reason: 'yastik-partisi' }))).rejects.toBeInstanceOf(PremiumRequiredError);
    expect((await ent.getQuota('u1')).used).toBe(0);
  });

  it('Premium kullanıcı kurar ve kartını seçer', async () => {
    const { svc, ent } = make();
    await ent.activate('u1', 'monthly');
    const ev = await svc.createEvent('u1', input({ reason: 'yastik-partisi', inviteCardId: 'yastik-pamuk' }));
    expect(ev).toMatchObject({ reason: 'yastik-partisi', title: 'Yastık partisi', inviteCardId: 'yastik-pamuk' });
  });

  it('kart başka sebebe aitse ya da kullanıcı ücretsizse kart yazılmaz', async () => {
    const { svc, ent } = make();
    const free = await svc.createEvent('u1', input({ inviteCardId: 'yastik-pamuk' }));
    expect(free.inviteCardId).toBeNull();
    await ent.activate('u1', 'monthly');
    const wrong = await svc.createEvent('u1', input({ reason: 'kahve', inviteCardId: 'yastik-pamuk' }));
    expect(wrong.inviteCardId).toBeNull();
  });

  it('yer tutucu alanlar her zaman boş (5.3, 5.5)', async () => {
    const { svc } = make();
    const ev = await svc.createEvent('u1', input());
    expect(ev).toMatchObject({ helperOrganizerId: null, inviteCode: null, inviteCardId: null });
  });

  it('eski kayıtlarda yeni alanlar null olarak tamamlanır', async () => {
    const { svc, store } = make();
    store.data.set('kimgeliyo.events.u1', JSON.stringify([{ id: 'eski', ownerId: 'u1', reason: 'kahve', title: 'Kahve', startsAt: '2026-12-20T10:00:00Z', inviteeIds: [], location: null, details: '', notes: '', createdAt: '2026-12-01T10:00:00Z', attendees: {} }]));
    expect(await svc.getEvent('u1', 'eski')).toMatchObject({ inviteCardId: null, helperOrganizerId: null, inviteCode: null, closedAt: null });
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
    expect(cardsForReason('kahve')).toEqual([]);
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
    ['nisan', 'nisan-sampanya', 'rings', '#2B2112'],
    ['dugun', 'dugun-fildisi', 'double-rings', '#F8F1E3'],
    ['kina', 'kina-bordo', 'henna', '#5A0F1E'],
    ['dogum-gunu', 'dogum-konfeti', 'party', '#B80F5C'],
    ['mezuniyet', 'mezuniyet-kep', 'cap', '#0F1B3D'],
  ])('%s sebebinin özel kartı var ve kilitsiz sebepte kalır', (reason, id, motif, bg) => {
    const [card] = cardsForReason(reason);
    expect(card).toMatchObject({ id, reasonKey: reason, motif, draft: false });
    expect(card.colors.background).toBe(bg);
    expect(isCardForReason(id, reason)).toBe(true);
    expect(isCardForReason(id, 'yastik-partisi')).toBe(false);
    expect(isPremiumReason(reason)).toBe(false);
    const c = renderCard(card, { guestName: 'Ayşe', hostName: 'Fatih', title: '', when: 'Cumartesi 20:00', place: 'Moda' });
    expect(c.greeting + c.line).not.toContain('{ad}');
    expect(c.title).toBe(findReason(reason)!.label);
    const text = cardShareText(card, { guestName: 'Ayşe', hostName: 'Fatih', title: '', when: 'Cumartesi 20:00', place: 'Moda' });
    expect(text).toContain(card.headline);
    expect(text).toContain('Cumartesi 20:00');
    expect(text).toContain('Sevgilerle, Fatih');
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

  it('ücretsiz kullanıcıda yeni sebepler kilitli değil, kart kaydı düşer; Premium\'da kalır', async () => {
    const { svc, ent } = make();
    const free = await svc.createEvent('u1', input({ reason: 'nisan', inviteCardId: 'nisan-sampanya' }));
    expect(free.inviteCardId).toBeNull();
    ent.setDemoPremium('u2', true);
    const prem = await svc.createEvent('u2', input({ reason: 'nisan', inviteCardId: 'nisan-sampanya' }));
    expect(prem.inviteCardId).toBe('nisan-sampanya');
  });

  it('kart-sebep eşleşmesi', () => {
    expect(isCardForReason('yastik-pamuk', 'yastik-partisi')).toBe(true);
    expect(isCardForReason('yastik-pamuk', 'kahve')).toBe(false);
    expect(isCardForReason('yok', 'yastik-partisi')).toBe(false);
    expect(isCardForReason(null, 'yastik-partisi')).toBe(false);
  });
});

describe('deneme hesabı Premium (6.2)', () => {
  it('fambo Premium sayılır: sınırsız etkinlik, kilitli sebep ve kart açık', async () => {
    const { svc, ent, store } = make();
    ent.setDemoPremium('fambo-id', true);
    expect(await ent.getStatus('fambo-id')).toMatchObject({ isPremium: true, source: 'demo', expiresAt: null });
    for (let i = 0; i < 5; i++) await svc.createEvent('fambo-id', input());
    const ev = await svc.createEvent('fambo-id', input({ reason: 'yastik-partisi', inviteCardId: 'yastik-pamuk' }));
    expect(ev).toMatchObject({ reason: 'yastik-partisi', inviteCardId: 'yastik-pamuk' });
    expect(await ent.getQuota('fambo-id')).toMatchObject({ limit: null, remaining: null, canCreate: true });
    // Cihaza Premium kaydı yazılmaz.
    expect(store.data.has('kimgeliyo.premium.fambo-id')).toBe(false);
  });

  it('başka hesaplar etkilenmez; kapatılınca ücretsiz kurallar döner', async () => {
    const { svc, ent } = make();
    ent.setDemoPremium('fambo-id', true);
    expect((await ent.getStatus('u2')).isPremium).toBe(false);
    await expect(svc.createEvent('u2', input({ reason: 'yastik-partisi' }))).rejects.toBeInstanceOf(PremiumRequiredError);
    ent.setDemoPremium('fambo-id', false);
    expect((await ent.getStatus('fambo-id')).isPremium).toBe(false);
  });
});

describe('test hesapları Premium: fambo ve fatih', () => {
  it('liste tek yerde: fambo ve fatih', () => {
    expect([...PREMIUM_TEST_USERNAMES].sort()).toEqual(['fambo', 'fatih']);
  });

  it('kullanıcı adı eşleşmesi: büyük/küçük harf ve baştaki @ fark etmez, başkası eşleşmez', () => {
    expect(isPremiumTestUsername('fatih')).toBe(true);
    expect(isPremiumTestUsername('@Fatih ')).toBe(true);
    expect(isPremiumTestUsername('fambo')).toBe(true);
    expect(isPremiumTestUsername('fatih2')).toBe(false);
    expect(isPremiumTestUsername('ayse')).toBe(false);
    expect(isPremiumTestUsername('')).toBe(false);
    expect(isPremiumTestUsername(null)).toBe(false);
  });

  it('fatih sınırsız Premium: kilitli sebep açık, aylık sınır yok, cihaza yazılmaz', async () => {
    const { svc, ent, store } = make();
    ent.setDemoPremium('fatih-id', isPremiumTestUsername('fatih'));
    expect(await ent.getStatus('fatih-id')).toMatchObject({ isPremium: true, source: 'demo', expiresAt: null });
    for (let i = 0; i < 5; i++) await svc.createEvent('fatih-id', input());
    await svc.createEvent('fatih-id', input({ reason: 'yastik-partisi' }));
    expect(await ent.getQuota('fatih-id')).toMatchObject({ limit: null, canCreate: true });
    expect(store.data.has('kimgeliyo.premium.fatih-id')).toBe(false);
  });

  it('fatih demo arkadaş ve demo geçmiş almaz; yalnızca fambo alır', async () => {
    const { svc } = make();
    expect(isDemoAccount('fatih')).toBe(false);
    expect(isDemoAccount('fambo')).toBe(true);
    expect(await svc.listFriends('fatih-id', 'fatih')).toEqual([]);
    expect(await svc.listFriends('fambo-id', 'fambo')).toHaveLength(DEMO_FRIENDS.length);
  });

  it('başka kullanıcı adı Premium olmaz', async () => {
    const { ent } = make();
    ent.setDemoPremium('u3', isPremiumTestUsername('ayse'));
    expect((await ent.getStatus('u3')).isPremium).toBe(false);
  });
});
