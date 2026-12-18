/**
 * Arayüz ölçeğini uygular: StyleSheet.create ile tanımlanan bütün stiller
 * ARAYUZ_OLCEGI (src/constants/olcek.ts) ile küçültülür.
 * Uygulama girişinde (src/giris-noktasi.ts, metro.config.js) her şeyden önce yüklenir;
 * böylece ekranlar stillerini oluşturmadan önce çalışır.
 */
import { Dimensions, StyleSheet } from 'react-native';

import { ekranaGoreOlcek, olcekStil, olcekStiller } from '@/constants/olcek';

/** Bu telefonda geçerli ölçek (ekran genişliğine göre). */
export const ETKIN_OLCEK = ekranaGoreOlcek(Dimensions.get('window')?.width ?? 0);

/** Satır içi (StyleSheet dışı) stilleri de aynı ölçekle küçültür; böylece her yazı aynı boyda kalır. */
export function olcekli<T extends Record<string, unknown>>(stil: T): T {
  return olcekStil(stil, ETKIN_OLCEK);
}

const ISARET = '__kimgeliyoOlcek';

type Olusturucu = typeof StyleSheet.create & { [ISARET]?: boolean };

export function arayuzOlceginiUygula(olcek: number = ETKIN_OLCEK): void {
  const asil = StyleSheet.create as Olusturucu;
  if (asil[ISARET] || olcek === 1) return;
  const olcekli = ((stiller: Parameters<typeof StyleSheet.create>[0]) =>
    asil.call(StyleSheet, olcekStiller(stiller as Record<string, unknown>, olcek) as typeof stiller)) as Olusturucu;
  olcekli[ISARET] = true;
  (StyleSheet as { create: Olusturucu }).create = olcekli;
}

arayuzOlceginiUygula();
