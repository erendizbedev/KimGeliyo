import { describe, expect, it } from '@jest/globals';

import { bildirimKartiGorunsunMu, hatirlatmasiKurulacaklar } from '@/lib/bildirim-izni';
import { BILDIRIM_KARTI_KEY, staleKeys, TOKEN_KEY } from '@/lib/session-store';

const sahip = { myRole: 'owner' as const };
const davetli = { myRole: 'invitee' as const };
const sorulabilir = { granted: false, canAskAgain: true };

describe('bildirimKartiGorunsunMu', () => {
  it('oluşturduğum etkinlik var, izin yok ve sorulabiliyorsa görünür', () => {
    expect(bildirimKartiGorunsunMu({ izin: sorulabilir, kapatildi: false, events: [davetli, sahip] })).toBe(true);
  });
  it('yalnızca davetli olduğum etkinlik ya da hiç etkinlik varsa görünmez', () => {
    expect(bildirimKartiGorunsunMu({ izin: sorulabilir, kapatildi: false, events: [davetli] })).toBe(false);
    expect(bildirimKartiGorunsunMu({ izin: sorulabilir, kapatildi: false, events: [] })).toBe(false);
  });
  it('izin verilmişse ya da artık sorulamıyorsa görünmez', () => {
    expect(bildirimKartiGorunsunMu({ izin: { granted: true, canAskAgain: true }, kapatildi: false, events: [sahip] })).toBe(false);
    expect(bildirimKartiGorunsunMu({ izin: { granted: false, canAskAgain: false }, kapatildi: false, events: [sahip] })).toBe(false);
  });
  it('kapatıldıysa ya da bilgiler henüz okunmadıysa görünmez', () => {
    expect(bildirimKartiGorunsunMu({ izin: sorulabilir, kapatildi: true, events: [sahip] })).toBe(false);
    expect(bildirimKartiGorunsunMu({ izin: sorulabilir, kapatildi: null, events: [sahip] })).toBe(false);
    expect(bildirimKartiGorunsunMu({ izin: null, kapatildi: false, events: [sahip] })).toBe(false);
  });
});

describe('hatirlatmasiKurulacaklar', () => {
  const now = Date.parse('2026-12-16T12:00:00Z');
  it('yalnızca oluşturduğum, kapanmamış, başlamamış etkinlikler', () => {
    const ileri = '2026-12-20T12:00:00Z';
    const evs = [
      { id: 'a', myRole: 'owner' as const, startsAt: ileri, closedAt: null },
      { id: 'b', myRole: 'invitee' as const, startsAt: ileri, closedAt: null },
      { id: 'c', myRole: 'owner' as const, startsAt: '2026-12-10T12:00:00Z', closedAt: null },
      { id: 'd', myRole: 'owner' as const, startsAt: ileri, closedAt: '2026-12-15T12:00:00Z' },
    ];
    expect(hatirlatmasiKurulacaklar(evs, now).map((e) => e.id)).toEqual(['a']);
  });
});

describe('açılış temizliği', () => {
  it('kart tercihi silinmez', () => {
    expect(staleKeys([TOKEN_KEY, BILDIRIM_KARTI_KEY, 'kimgeliyo.eski'])).toEqual(['kimgeliyo.eski']);
  });
});
