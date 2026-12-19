import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { Bosluk } from '@/constants/olcu';

/**
 * Ortak düğmeler (onaylanan düğme tasarımı, 14 Aralık 2026; /mnt/project-files/tasarim/dugmeler/).
 * 1 ana: sarı dolgu, koyu yazı · 2 ikinci: çerçeveli, açık yazı · 3 metin: yalnızca sarı yazı
 * 4 tehlike: kırmızı dolgu (çıkış, silme). Hepsinde: basılı (koyulaşır + %97), kapalı (gri), yükleniyor (halka + soluk yazı).
 * 5 IkonDugme: yuvarlak kısayol (zil: sarı + yeni bildirim noktası).
 */
export type DugmeTuru = 'ana' | 'ikinci' | 'metin' | 'tehlike';

/** Düğme renkleri (palet: "Yumuşak gece"). */
export const DugmeRenk = {
  anaBasili: Brand.yellowDark,
  tehlike: Brand.dangerStrong,
  tehlikeBasili: Brand.dangerPressed,
  kapaliZemin: Brand.surfaceRaised,
  kapaliYazi: Brand.disabledText,
  kapaliCizgi: Brand.disabledLine,
} as const;

type Renk = { zemin: string; basili: string; yazi: string; kenar?: string; basiliKenar?: string };

const RENK: Record<DugmeTuru, Renk> = {
  ana: { zemin: Brand.yellow, basili: DugmeRenk.anaBasili, yazi: Brand.black },
  ikinci: { zemin: 'transparent', basili: Brand.surfaceRaised, yazi: Brand.text, kenar: Brand.line, basiliKenar: Brand.yellow },
  metin: { zemin: 'transparent', basili: Brand.surfaceRaised, yazi: Brand.yellow },
  tehlike: { zemin: DugmeRenk.tehlike, basili: DugmeRenk.tehlikeBasili, yazi: Brand.black },
};

/** Dönen küçük yükleme halkası. */
export function YuklemeHalkasi({ renk, boyut = 16 }: { renk: string; boyut?: number }) {
  const donus = useSharedValue(0);
  useEffect(() => {
    donus.set(withRepeat(withTiming(1, { duration: 800, easing: Easing.linear, reduceMotion: ReduceMotion.Never }), -1, false, undefined, ReduceMotion.Never));
    return () => cancelAnimation(donus);
  }, [donus]);
  const donusStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${donus.get() * 360}deg` }] }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        {
          width: boyut,
          height: boyut,
          borderRadius: boyut / 2,
          borderWidth: 2.5,
          borderColor: renk,
          borderRightColor: 'transparent',
          opacity: 0.8,
        },
        donusStyle,
      ]}
    />
  );
}

export function Dugme({
  etiket,
  tur = 'ana',
  onPress,
  kapali,
  yukleniyor,
  ikon,
  sagIkon,
  yukseklik = 56,
  testID,
  accessibilityLabel,
  maxFontSizeMultiplier = 1.3,
  style,
}: {
  etiket: string;
  tur?: DugmeTuru;
  onPress?: () => void;
  /** Kapalı: gri, dokunulamaz. */
  kapali?: boolean;
  /** Yükleniyor: halka + soluk yazı, dokunulamaz. */
  yukleniyor?: boolean;
  ikon?: ReactNode;
  sagIkon?: ReactNode;
  yukseklik?: number;
  testID?: string;
  accessibilityLabel?: string;
  maxFontSizeMultiplier?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const r = RENK[tur];
  const dolgulu = tur === 'ana' || tur === 'tehlike';
  const yaziRengi = kapali ? (dolgulu ? DugmeRenk.kapaliYazi : DugmeRenk.kapaliCizgi) : r.yazi;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={kapali || yukleniyor}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!kapali, busy: !!yukleniyor }}
      style={({ pressed }) => [
        stil.dugme,
        { minHeight: Math.max(yukseklik, tur === 'metin' ? 44 : TOUCH_MIN), borderRadius: yukseklik >= 52 ? 16 : 14 },
        r.kenar ? { borderWidth: 1.5, borderColor: r.kenar } : null,
        tur === 'metin' && stil.metin,
        { backgroundColor: r.zemin },
        pressed && { backgroundColor: r.basili, transform: [{ scale: 0.97 }] },
        pressed && r.basiliKenar ? { borderColor: r.basiliKenar } : null,
        kapali && (dolgulu ? { backgroundColor: DugmeRenk.kapaliZemin } : { borderColor: Brand.surfaceRaised }),
        style,
      ]}>
      {yukleniyor ? <YuklemeHalkasi renk={yaziRengi} /> : ikon}
      <Text
        style={[stil.etiket, { color: yaziRengi }, yukleniyor && { opacity: 0.55 }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        maxFontSizeMultiplier={maxFontSizeMultiplier}>
        {etiket}
      </Text>
      {yukleniyor ? null : sagIkon}
    </Pressable>
  );
}

/**
 * Yuvarlak ikon düğmesi (Ekle, Paylaş, Daha fazla, Zil). `vurgu`: sarı zemin (zil).
 * `nokta` > 0 ise sağ üstte yeni bildirim noktası (sayıyla).
 */
export function IkonDugme({
  ikon,
  etiket,
  onPress,
  vurgu,
  nokta,
  kapali,
  boyut = 44,
  testID,
  noktaTestID,
}: {
  ikon: ReactNode;
  etiket: string;
  onPress?: () => void;
  vurgu?: boolean;
  nokta?: number;
  kapali?: boolean;
  boyut?: number;
  testID?: string;
  noktaTestID?: string;
}) {
  const sayi = nokta && nokta > 0 ? nokta : 0;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={kapali}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={etiket}
      accessibilityState={{ disabled: !!kapali }}
      style={stil.ikonKutu}>
      {({ pressed }) => (
        <View
          style={[
            { width: boyut, height: boyut, borderRadius: boyut / 2, alignItems: 'center', justifyContent: 'center' },
            { backgroundColor: vurgu ? Brand.yellow : Brand.surfaceRaised },
            pressed && { backgroundColor: vurgu ? DugmeRenk.anaBasili : Brand.line, transform: [{ scale: 0.97 }] },
            kapali && { backgroundColor: Brand.surfaceRaised, opacity: 0.45 },
          ]}>
          {ikon}
          {sayi ? (
            <View style={[stil.nokta, { borderColor: Brand.black }]} testID={noktaTestID}>
              <Text style={stil.noktaYazi} maxFontSizeMultiplier={1.1}>
                {sayi > 99 ? '99+' : sayi}
              </Text>
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const stil = StyleSheet.create({
  dugme: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b10, paddingHorizontal: Bosluk.b18 },
  metin: { paddingHorizontal: Bosluk.b10 },
  etiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, flexShrink: 1 },
  ikonKutu: { width: TOUCH_MIN, height: TOUCH_MIN, alignItems: 'center', justifyContent: 'center' },
  nokta: {
    position: 'absolute',
    top: -3,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: Bosluk.b4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: DugmeRenk.tehlike,
  },
  noktaYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.minik, lineHeight: 12, color: Brand.black },
});
