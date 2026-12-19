import { afterEach, describe, expect, it } from '@jest/globals';
import { StyleSheet } from 'react-native';

import { Brand, kontrastRengi, YUKSEK_KONTRAST_RENK } from '@/constants/brand';
import { olcekDeger } from '@/constants/olcek';
import { arayuzSurumu, arayuzTercihiniAyarla, ETKIN_OLCEK, olcekli, YAZI_CARPANI, YUKSEK_KONTRAST } from '@/lib/arayuz-olcegi';
import {
  tercihiCoz,
  tercihiKaydet,
  tercihiYaz,
  tercihiYukle,
  VARSAYILAN_TERCIH,
  YAZI_BOYUTU_CARPANI,
  YAZI_BOYUTU_SECENEKLERI,
} from '@/lib/erisilebilirlik';
import { ERISILEBILIRLIK_KEY } from '@/lib/session-store';
import { memoryStore } from './yardimci/sahte-sunucu';

/** WCAG göreli parlaklık ve kontrast oranı. */
function kontrast(a: string, b: string): number {
  const L = (h: string) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [L(a), L(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

afterEach(() => {
  arayuzTercihiniAyarla({ yaziCarpani: 1, yuksekKontrast: false });
});

describe('erişilebilirlik tercihi', () => {
  it('yazı boyu çarpanları ve seçenekler', () => {
    expect(YAZI_BOYUTU_CARPANI).toEqual({ standart: 1, buyuk: 1.15, cokBuyuk: 1.3 });
    expect(YAZI_BOYUTU_SECENEKLERI.map((s) => s.etiket)).toEqual(['Standart', 'Büyük', 'Çok büyük']);
  });

  it('saklanan metni çözer; bozuk veride varsayılana düşer', () => {
    expect(tercihiCoz(null)).toEqual(VARSAYILAN_TERCIH);
    expect(tercihiCoz('bozuk{')).toEqual(VARSAYILAN_TERCIH);
    expect(tercihiCoz('{"yaziBoyutu":"dev","yuksekKontrast":"evet"}')).toEqual(VARSAYILAN_TERCIH);
    expect(tercihiCoz(tercihiYaz({ yaziBoyutu: 'cokBuyuk', yuksekKontrast: true }))).toEqual({ yaziBoyutu: 'cokBuyuk', yuksekKontrast: true });
  });

  it('telefonda kalıcı: kaydedilen tercih yeniden açılışta okunur', async () => {
    const store = memoryStore();
    expect(await tercihiYukle(store)).toEqual(VARSAYILAN_TERCIH);
    await tercihiKaydet(store, { yaziBoyutu: 'buyuk', yuksekKontrast: true });
    expect(store.data.get(ERISILEBILIRLIK_KEY)).toBeDefined();
    expect(await tercihiYukle(store)).toEqual({ yaziBoyutu: 'buyuk', yuksekKontrast: true });
  });

  it('depo hatası uygulamayı durdurmaz', async () => {
    const bozuk = { getItem: () => Promise.reject(new Error('x')), setItem: () => Promise.reject(new Error('x')), removeItem: async () => undefined };
    expect(await tercihiYukle(bozuk)).toEqual(VARSAYILAN_TERCIH);
    await expect(tercihiKaydet(bozuk, VARSAYILAN_TERCIH)).resolves.toBeUndefined();
  });
});

describe('yazı boyu ölçeğe bağlı', () => {
  it('çarpan yalnız fontSize ve lineHeight’ı büyütür', () => {
    expect(olcekDeger('fontSize', 20, 1, 1.3)).toBe(26);
    expect(olcekDeger('lineHeight', 30, 1, 1.15)).toBe(35);
    expect(olcekDeger('padding', 20, 1, 1.3)).toBe(20);
    expect(olcekDeger('width', 100, 0.9, 1.3)).toBe(90);
  });

  it('StyleSheet stilleri ve olcekli tercih değişince yeni boyla okunur', () => {
    const s = StyleSheet.create({ yazi: { fontSize: 20, padding: 20 } });
    const once = StyleSheet.flatten(s.yazi);
    const surum = arayuzSurumu();
    arayuzTercihiniAyarla({ yaziCarpani: 1.3, yuksekKontrast: false });
    expect(arayuzSurumu()).toBe(surum + 1);
    expect(YAZI_CARPANI).toBe(1.3);
    const sonra = StyleSheet.flatten(s.yazi);
    expect(sonra?.fontSize).toBe(Math.round(20 * ETKIN_OLCEK * 1.3));
    expect(sonra?.padding).toBe(once?.padding);
    expect(olcekli({ fontSize: 20 }).fontSize).toBe(Math.round(20 * ETKIN_OLCEK * 1.3));
    // Aynı tercih yeniden verilince sürüm artmaz.
    arayuzTercihiniAyarla({ yaziCarpani: 1.3, yuksekKontrast: false });
    expect(arayuzSurumu()).toBe(surum + 1);
  });
});

describe('kontrast', () => {
  it('ikincil yazılar siyahta ve kartta WCAG AA (≥4.5:1)', () => {
    for (const renk of [Brand.textMuted, Brand.textFaint, Brand.gray]) {
      expect(kontrast(renk, Brand.black)).toBeGreaterThanOrEqual(4.5);
      expect(kontrast(renk, Brand.surface)).toBeGreaterThanOrEqual(4.5);
    }
    expect(kontrast(Brand.textMuted, Brand.surfaceRaised)).toBeGreaterThanOrEqual(4.5);
  });

  it('denetim kenarı (giriş, aç/kapa, ikincil düğme) ≥3:1', () => {
    expect(kontrast(Brand.kenarGuclu, Brand.black)).toBeGreaterThanOrEqual(3);
    expect(kontrast(Brand.kenarGuclu, Brand.surface)).toBeGreaterThanOrEqual(3);
  });

  it('yüksek kontrast Brand değerlerini ve önceden yüklenmiş stilleri günceller, kapatınca geri döner', () => {
    const normal = Brand.textMuted;
    const s = StyleSheet.create({ alt: { color: Brand.textMuted, borderColor: Brand.line } });
    arayuzTercihiniAyarla({ yaziCarpani: 1, yuksekKontrast: true });
    expect(YUKSEK_KONTRAST).toBe(true);
    expect(Brand.textMuted).toBe(YUKSEK_KONTRAST_RENK.textMuted);
    expect(StyleSheet.flatten(s.alt)).toMatchObject({ color: YUKSEK_KONTRAST_RENK.textMuted, borderColor: YUKSEK_KONTRAST_RENK.line });
    // Açıkken yüklenen modülün stili de kapatınca normale döner.
    const sonraki = StyleSheet.create({ alt: { color: Brand.textMuted } });
    arayuzTercihiniAyarla({ yaziCarpani: 1, yuksekKontrast: false });
    expect(Brand.textMuted).toBe(normal);
    expect(StyleSheet.flatten(s.alt)?.color).toBe(normal);
    expect(StyleSheet.flatten(sonraki.alt)?.color).toBe(normal);
    expect(kontrastRengi('#123456', true)).toBe('#123456');
  });

  it('yüksek kontrastta ikincil yazı beyaza yakın (≥12:1)', () => {
    expect(kontrast(YUKSEK_KONTRAST_RENK.textMuted, Brand.surface)).toBeGreaterThanOrEqual(12);
    expect(kontrast(YUKSEK_KONTRAST_RENK.textFaint, Brand.surface)).toBeGreaterThanOrEqual(12);
  });
});
