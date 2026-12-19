import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { IconName } from '@/components/kimgeliyo/icon-data';
import { IkonKutu, Kart } from '@/components/sevdigim';
import { Brand, BrandFonts, type PastelTon } from '@/constants/brand';
import { Bosluk } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';

/**
 * Yol gösteren boş ekran (iyileştirme Madde 1): ikon + başlık + açıklama + eylem düğmeleri.
 * Veri yokken ekran yarısı siyah kalmasın, kullanıcı ne yapacağını görsün. Uydurma içerik göstermez.
 * `eylemler`: GradyanDugme (ana eylem, en fazla bir) ve/veya CizgiDugme (ikincil).
 */
export function BosDurumKarti({
  ikon,
  ton = 'lavanta',
  baslik,
  aciklama,
  eylemler,
  testID,
}: {
  ikon: IconName;
  ton?: PastelTon;
  baslik: string;
  aciklama: string;
  eylemler?: ReactNode;
  testID?: string;
}) {
  return (
    <Kart testID={testID} dolgu={Bosluk.b20} style={styles.kart}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <IkonKutu ikon={ikon} ton={ton} boyut={64} />
      </View>
      <Text style={styles.baslik} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
        {baslik}
      </Text>
      <Text style={styles.aciklama} maxFontSizeMultiplier={1.3}>
        {aciklama}
      </Text>
      {eylemler ? <View style={styles.eylemler}>{eylemler}</View> : null}
    </Kart>
  );
}

const styles = StyleSheet.create({
  kart: { alignItems: 'center' },
  baslik: {
    fontFamily: BrandFonts.bold,
    fontSize: Yazi.bolum + 2,
    lineHeight: 26,
    letterSpacing: -0.3,
    color: Brand.text,
    textAlign: 'center',
    marginTop: Bosluk.b14,
  },
  aciklama: {
    fontFamily: BrandFonts.body,
    fontSize: Yazi.kart,
    lineHeight: 22,
    color: Brand.textMuted,
    textAlign: 'center',
    marginTop: Bosluk.b6,
  },
  eylemler: { alignSelf: 'stretch', gap: Bosluk.b10, marginTop: Bosluk.b18 },
});
