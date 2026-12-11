import { describe, expect, it } from '@jest/globals';

import { ICONS } from '@/components/kimgeliyo/icon-data';
import { GONDERIM_ACIK, KONULAR, MESAJ_EN_AZ, MESAJ_EN_COK, cihazMetni, geriBildirimOlustur, konuBul, mesajHatasi } from '@/lib/iletisim';

describe('Bize ulaşın', () => {
  it('4 konu var: Hata, Eksik özellik, Fikir, Diğer; ikonları tanımlı', () => {
    expect(KONULAR.map((k) => k.baslik)).toEqual(['Hata', 'Eksik özellik', 'Fikir', 'Diğer']);
    for (const k of KONULAR) expect(k.ikon in ICONS).toBe(true);
    expect(konuBul('fikir')?.baslik).toBe('Fikir');
    expect(konuBul('yok')).toBeUndefined();
  });

  it('mesaj uzunluğu denetlenir', () => {
    expect(mesajHatasi('kısa')).not.toBeNull();
    expect(mesajHatasi('   ' + 'a'.repeat(MESAJ_EN_AZ - 1) + '   ')).not.toBeNull();
    expect(mesajHatasi('a'.repeat(MESAJ_EN_AZ))).toBeNull();
    expect(mesajHatasi('a'.repeat(MESAJ_EN_COK + 1))).not.toBeNull();
  });

  it('geri bildirim kaydı cihaz bilgisini taşır, mesajı kırpar', () => {
    const cihaz = { platform: 'Android', surum: '34', uygulama: '0.9.0' };
    const g = geriBildirimOlustur({ konu: 'hata', mesaj: '  Uygulama kapandı.  ', kullanici: '@fambo', cihaz, simdi: new Date('2026-12-11T10:00:00Z') });
    expect(g.mesaj).toBe('Uygulama kapandı.');
    expect(g.tarih).toBe('2026-12-11T10:00:00.000Z');
    expect(g.ekranGoruntusu).toBeUndefined();
    expect(cihazMetni(cihaz)).toBe('Android 34 · KimGeliyo? v0.9.0');
  });

  it('sunucu bağlanana kadar gönderim kapalı', () => {
    expect(GONDERIM_ACIK).toBe(false);
  });
});
