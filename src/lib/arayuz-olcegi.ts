/**
 * Arayüz ölçeğini uygular: StyleSheet.create ile tanımlanan bütün stiller
 * ARAYUZ_OLCEGI (src/constants/olcek.ts) ile küçültülür.
 * Uygulama girişinde (src/giris-noktasi.ts, metro.config.js) her şeyden önce yüklenir;
 * böylece ekranlar stillerini oluşturmadan önce çalışır.
 *
 * Erişilebilirlik (Ayarlar > Yazı boyutu, Yüksek kontrast): `arayuzTercihiniAyarla` yazı çarpanını ve kontrastı değiştirir.
 * StyleSheet.create'in döndürdüğü her stil, okunduğu anda geçerli tercihle hesaplanır (tercih değişince bir kez yeniden);
 * böylece uygulama yeniden çizilince (ErisilebilirlikProvider ağacı yeniden kurar) bütün ekranlar yeni boyda ve renkte görünür.
 */
import { Dimensions, StyleSheet } from 'react-native';

import { kontrastRengi, markaKontrastiniUygula } from '@/constants/brand';
import { ekranaGoreOlcek, olcekStil } from '@/constants/olcek';

/** Bu telefonda geçerli düzen ölçeği (ekran genişliğine göre). Yazı çarpanından etkilenmez. */
export const ETKIN_OLCEK = ekranaGoreOlcek(Dimensions.get('window')?.width ?? 0);

/** Yazı boyu çarpanı (1 standart, 1.15 büyük, 1.3 çok büyük). Yalnız fontSize ve lineHeight'ı büyütür. */
export let YAZI_CARPANI = 1;
/** Yüksek kontrast açık mı. */
export let YUKSEK_KONTRAST = false;
/** Tercih her değiştiğinde artar; stiller bu sürüme göre yeniden hesaplanır. */
let surum = 0;

export function arayuzSurumu(): number {
  return surum;
}

/** Yazı çarpanını ve kontrastı uygular (Brand renkleri de güncellenir). Değişiklik yoksa bir şey yapmaz. */
export function arayuzTercihiniAyarla({ yaziCarpani, yuksekKontrast }: { yaziCarpani: number; yuksekKontrast: boolean }): void {
  if (yaziCarpani === YAZI_CARPANI && yuksekKontrast === YUKSEK_KONTRAST) return;
  YAZI_CARPANI = yaziCarpani;
  YUKSEK_KONTRAST = yuksekKontrast;
  markaKontrastiniUygula(yuksekKontrast);
  surum++;
}

const renkAnahtariMi = (anahtar: string) => anahtar === 'color' || anahtar.endsWith('Color');

/** Ölçek + yazı çarpanı + kontrast rengi. */
function stilHesapla<T extends Record<string, unknown>>(stil: T): T {
  const yeni = olcekStil(stil, ETKIN_OLCEK, YAZI_CARPANI) as Record<string, unknown>;
  for (const anahtar of Object.keys(yeni)) {
    const deger = yeni[anahtar];
    if (typeof deger === 'string' && renkAnahtariMi(anahtar)) yeni[anahtar] = kontrastRengi(deger, YUKSEK_KONTRAST);
  }
  return yeni as T;
}

/** Satır içi (StyleSheet dışı) stilleri de aynı ölçekle, yazı çarpanıyla ve kontrastla hesaplar. */
export function olcekli<T extends Record<string, unknown>>(stil: T): T {
  return stilHesapla(stil);
}

const ISARET = '__kimgeliyoOlcek';

type Olusturucu = typeof StyleSheet.create & { [ISARET]?: boolean };
type StilGrubu = Record<string, unknown>;

/** Stil grubunu tercih sürümüne bağlı, tembel hesaplanan bir nesneye çevirir. */
function dinamikGrup(asil: Olusturucu, stiller: StilGrubu): StilGrubu {
  let onbellek: { surum: number; grup: StilGrubu } | null = null;
  const guncel = () => {
    if (!onbellek || onbellek.surum !== surum) {
      const hesap: StilGrubu = {};
      for (const ad of Object.keys(stiller)) {
        const stil = stiller[ad];
        hesap[ad] = stil && typeof stil === 'object' && !Array.isArray(stil) ? stilHesapla(stil as StilGrubu) : stil;
      }
      onbellek = { surum, grup: asil.call(StyleSheet, hesap as Parameters<typeof StyleSheet.create>[0]) as StilGrubu };
    }
    return onbellek.grup;
  };
  const sonuc: StilGrubu = {};
  for (const ad of Object.keys(stiller)) Object.defineProperty(sonuc, ad, { enumerable: true, get: () => guncel()[ad] });
  return sonuc;
}

export function arayuzOlceginiUygula(): void {
  const asil = StyleSheet.create as Olusturucu;
  if (asil[ISARET]) return;
  const yeni = ((stiller: Parameters<typeof StyleSheet.create>[0]) => dinamikGrup(asil, stiller as StilGrubu)) as unknown as Olusturucu;
  yeni[ISARET] = true;
  (StyleSheet as { create: Olusturucu }).create = yeni;
}

arayuzOlceginiUygula();
