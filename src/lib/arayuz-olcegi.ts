/**
 * Arayüz ölçeğini uygular: StyleSheet.create ile tanımlanan bütün stiller
 * ARAYUZ_OLCEGI (src/constants/olcek.ts) ile küçültülür.
 * Uygulama girişinde (src/giris-noktasi.ts, metro.config.js) her şeyden önce yüklenir;
 * böylece ekranlar stillerini oluşturmadan önce çalışır.
 */
import { StyleSheet } from 'react-native';

import { ARAYUZ_OLCEGI, olcekStiller } from '@/constants/olcek';

const ISARET = '__kimgeliyoOlcek';

type Olusturucu = typeof StyleSheet.create & { [ISARET]?: boolean };

export function arayuzOlceginiUygula(olcek: number = ARAYUZ_OLCEGI): void {
  const asil = StyleSheet.create as Olusturucu;
  if (asil[ISARET] || olcek === 1) return;
  const olcekli = ((stiller: Parameters<typeof StyleSheet.create>[0]) =>
    asil.call(StyleSheet, olcekStiller(stiller as Record<string, unknown>, olcek) as typeof stiller)) as Olusturucu;
  olcekli[ISARET] = true;
  (StyleSheet as { create: Olusturucu }).create = olcekli;
}

arayuzOlceginiUygula();
