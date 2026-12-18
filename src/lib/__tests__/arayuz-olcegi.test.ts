import { describe, expect, it } from '@jest/globals';
import { StyleSheet } from 'react-native';

import { ARAYUZ_OLCEGI, ekranaGoreOlcek, MIN_DOKUNMA, MIN_YAZI, olcekDeger, olcekStiller } from '@/constants/olcek';
import { arayuzOlceginiUygula, ETKIN_OLCEK, olcekli } from '@/lib/arayuz-olcegi';

describe('arayüz ölçeği', () => {
  it('%8-12 arası küçültür', () => {
    expect(ARAYUZ_OLCEGI).toBeGreaterThanOrEqual(0.88);
    expect(ARAYUZ_OLCEGI).toBeLessThanOrEqual(0.92);
  });

  it('yazı, boşluk ve köşeleri orantılı küçültür', () => {
    expect(olcekDeger('fontSize', 20, 0.9)).toBe(18);
    expect(olcekDeger('lineHeight', 30, 0.9)).toBe(27);
    expect(olcekDeger('paddingHorizontal', 24, 0.9)).toBe(22);
    expect(olcekDeger('gap', 10, 0.9)).toBe(9);
    expect(olcekDeger('borderRadius', 16, 0.9)).toBe(14);
    expect(olcekDeger('letterSpacing', 1, 0.9)).toBe(1);
    expect(olcekDeger('letterSpacing', 4, 0.9)).toBe(3.6);
  });

  it('renk, kenarlık, flex ve yüzdeleri değiştirmez', () => {
    expect(olcekDeger('color', '#F2B705')).toBe('#F2B705');
    expect(olcekDeger('borderWidth', 3)).toBe(3);
    expect(olcekDeger('flex', 4)).toBe(4);
    expect(olcekDeger('opacity', 0.5)).toBe(0.5);
    expect(olcekDeger('width', '100%')).toBe('100%');
    expect(olcekDeger('marginTop', 2)).toBe(2);
  });

  it('dokunma alanı 44dp altına inmez', () => {
    for (const anahtar of ['width', 'height', 'minWidth', 'minHeight']) {
      for (const deger of [44, 46, 48, 52]) {
        expect(olcekDeger(anahtar, deger) as number).toBeGreaterThanOrEqual(MIN_DOKUNMA);
      }
    }
    // Yazı-buton (minHeight 40) de 44dp olur.
    expect(olcekDeger('minHeight', 40)).toBe(MIN_DOKUNMA);
    // 44'ten küçük süs ölçüleri (ikon vb.) normal küçülür.
    expect(olcekDeger('width', 24, 0.9)).toBe(22);
  });

  it('yazı okunur sınırın altına inmez', () => {
    expect(olcekDeger('fontSize', 11) as number).toBeGreaterThanOrEqual(MIN_YAZI);
    expect(olcekDeger('fontSize', 12) as number).toBeGreaterThanOrEqual(MIN_YAZI);
  });

  it('satır yüksekliği yazı boyunun altına inmez', () => {
    for (const [boy, satir] of [[13, 18], [15, 23], [16, 22], [44, 48]]) {
      expect(olcekDeger('lineHeight', satir) as number).toBeGreaterThanOrEqual(olcekDeger('fontSize', boy) as number);
    }
  });

  it('stil grubunu kopyalar, asıl nesneyi bozmaz', () => {
    const asil = { kart: { padding: 20, color: '#fff' }, bos: null };
    const sonuc = olcekStiller(asil as Record<string, unknown>, 0.9) as typeof asil;
    expect(sonuc.kart).toEqual({ padding: 18, color: '#fff' });
    expect(asil.kart.padding).toBe(20);
  });

  it('StyleSheet.create ölçekli çalışır ve iki kez uygulanmaz', () => {
    arayuzOlceginiUygula();
    arayuzOlceginiUygula();
    const s = StyleSheet.create({ baslik: { fontSize: 40, minHeight: 48 } });
    expect(StyleSheet.flatten(s.baslik)).toEqual({ fontSize: Math.round(40 * ETKIN_OLCEK), minHeight: Math.max(Math.round(48 * ETKIN_OLCEK), MIN_DOKUNMA) });
  });

  it('telefona göre ölçek: tasarım genişliğinde ARAYUZ_OLCEGI, dar/geniş ekranda sınırlı', () => {
    expect(ekranaGoreOlcek(390)).toBe(ARAYUZ_OLCEGI);
    expect(ekranaGoreOlcek(320)).toBeCloseTo(ARAYUZ_OLCEGI * 0.9, 3);
    expect(ekranaGoreOlcek(1200)).toBeCloseTo(ARAYUZ_OLCEGI * 1.08, 3);
    expect(ekranaGoreOlcek(0)).toBe(ARAYUZ_OLCEGI);
  });

  it('satır içi stil de aynı ölçekle küçülür', () => {
    expect(olcekli({ fontSize: 20 })).toEqual({ fontSize: Math.max(Math.round(20 * ETKIN_OLCEK), MIN_YAZI) });
  });
});
