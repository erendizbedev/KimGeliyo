import { describe, expect, it } from '@jest/globals';

import { gorunurYukseklik, KLAVYE_BOSLUGU, kutuBuAlandaMi, odakKaydirmasi } from '@/lib/klavye';

// 800 boyunda bir ekranda üstten 100'de başlayan, 700 yüksekliğinde kaydırma alanı.
const temel = { alanUst: 100, alanYukseklik: 700, kaydirma: 0, klavyeUst: 500 as number | null };

describe('klavye', () => {
  it('görünen yüksekliği klavyenin üstüyle sınırlar', () => {
    expect(gorunurYukseklik(100, 700, 500)).toBe(400);
    expect(gorunurYukseklik(100, 700, null)).toBe(700);
    expect(gorunurYukseklik(100, 300, 900)).toBe(300);
    expect(gorunurYukseklik(100, 700, 50)).toBe(0);
  });

  it('kutu zaten görünüyorsa kaydırmaz', () => {
    expect(odakKaydirmasi({ ...temel, girdiUst: 100, girdiYukseklik: 50 })).toBeNull();
  });

  it('klavyenin altında kalan kutuyu klavyenin üstüne getirir', () => {
    // Kutu içerikte 600'de; görünen 400. Alt kenar + boşluk = 666 → 666 - 400 = 266.
    expect(odakKaydirmasi({ ...temel, girdiUst: 600, girdiYukseklik: 50 })).toBe(600 + 50 + KLAVYE_BOSLUGU - 400);
  });

  it('mevcut kaydırmayı hesaba katar', () => {
    expect(odakKaydirmasi({ ...temel, kaydirma: 300, girdiUst: 600, girdiYukseklik: 50 })).toBeNull();
    expect(odakKaydirmasi({ ...temel, kaydirma: 100, girdiUst: 600, girdiYukseklik: 50, bosluk: 0 })).toBe(250);
  });

  it('üstte kaybolan kutuyu aşağı indirir', () => {
    expect(odakKaydirmasi({ ...temel, kaydirma: 500, girdiUst: 200, girdiYukseklik: 50 })).toBe(200 - KLAVYE_BOSLUGU);
  });

  it('kaydırmayı sıfırın altına düşürmez', () => {
    expect(odakKaydirmasi({ ...temel, kaydirma: 40, girdiUst: 5, girdiYukseklik: 30 })).toBe(0);
  });

  it('görünen alandan uzun kutuda alt kenarı gösterir', () => {
    expect(odakKaydirmasi({ ...temel, girdiUst: 100, girdiYukseklik: 600, bosluk: 0 })).toBe(300);
  });

  it('klavye kapalıyken tüm alanı görünür sayar', () => {
    expect(odakKaydirmasi({ ...temel, klavyeUst: null, girdiUst: 600, girdiYukseklik: 50 })).toBeNull();
  });

  it('görünen alan yoksa bir şey yapmaz', () => {
    expect(odakKaydirmasi({ ...temel, klavyeUst: 90, girdiUst: 600, girdiYukseklik: 50 })).toBeNull();
  });

  it('kutunun bu kaydırma alanında olup olmadığını konumlardan anlar', () => {
    // Alan pencerede 100'de, 50 kaydırılmış: içerikte 300'deki kutu pencerede 350'de görünür.
    expect(kutuBuAlandaMi({ alanUst: 100, kaydirma: 50, girdiIcerikUst: 300, girdiPencereUst: 350 })).toBe(true);
    expect(kutuBuAlandaMi({ alanUst: 100, kaydirma: 50, girdiIcerikUst: 300, girdiPencereUst: 351.5 })).toBe(true);
    // Alt penceredeki kutu: ölçüm alt pencereye göre gelir, pencere konumu tutmaz.
    expect(kutuBuAlandaMi({ alanUst: 100, kaydirma: 50, girdiIcerikUst: 600, girdiPencereUst: 600 })).toBe(false);
  });
});
