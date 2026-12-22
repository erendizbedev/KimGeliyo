import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Defs, LinearGradient, Rect } from 'react-native-svg';

import { pastelDuraklar, TamDolgu, useSvgId } from '@/components/sevdigim/arka-plan';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';

/**
 * Türü parametreyle seçilen ortak düğme (parola, bildirim izni, marka düğmesi). Görünüm Sevdiğim Tasarım düğmeleriyle aynıdır
 * (src/components/sevdigim/dugme.tsx): hap biçimi, Inter Bold.
 * ana: pastel gradyan, koyu yazı · ikinci: koyu yüzey + ince kenar · metin: lavanta yazı · tehlike: pembe yazı + ince pembe kenar.
 * Yeni ekranlarda doğrudan GradyanDugme / CizgiDugme / TehlikeDugme kullanılır.
 */
export type DugmeTuru = 'ana' | 'ikinci' | 'metin' | 'tehlike';

/** Kapalı düğmenin renkleri (düğmenin içine ikon koyan ekranlar için). */
export const DugmeRenk = {
  kapaliZemin: Brand.surfaceRaised,
  kapaliYazi: Brand.disabledText,
  kapaliCizgi: Brand.disabledLine,
} as const;

const YAZI_RENGI: Record<DugmeTuru, string> = { ana: Brand.koyuYazi, ikinci: Brand.text, metin: Brand.lavanta, tehlike: Brand.pembe };

/** Ana düğmenin pastel gradyan dolgusu. */
function Gradyan() {
  const id = useSvgId('dugme');
  return (
    <TamDolgu>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          {pastelDuraklar()}
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
    </TamDolgu>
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
  const pasif = kapali || yukleniyor;
  const yaziRengi = kapali ? Brand.disabledText : YAZI_RENGI[tur];
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={pasif}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? etiket}
      accessibilityState={{ disabled: !!kapali, busy: !!yukleniyor }}
      style={({ pressed }) => [
        stil.dugme,
        { minHeight: Math.max(TOUCH_MIN, yukseklik * ETKIN_OLCEK) },
        stil[tur],
        kapali && (tur === 'ana' ? stil.anaKapali : tur === 'metin' ? null : stil.cizgiKapali),
        pressed && stil.basili,
        pressed && tur !== 'ana' && stil.zeminBasili,
        style,
      ]}>
      {tur === 'ana' && !kapali ? <Gradyan /> : null}
      {/* zIndex: web'de mutlak gradyan katmanı ikonun üstüne binmesin. */}
      {yukleniyor ? <ActivityIndicator color={yaziRengi} /> : ikon ? <View style={stil.ikon}>{ikon}</View> : null}
      <Text
        style={[stil.etiket, { color: yaziRengi }, yukleniyor && stil.soluk]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        maxFontSizeMultiplier={maxFontSizeMultiplier}>
        {etiket}
      </Text>
      {!yukleniyor && sagIkon ? <View style={stil.ikon}>{sagIkon}</View> : null}
    </Pressable>
  );
}

const stil = StyleSheet.create({
  dugme: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b8, paddingHorizontal: Bosluk.b20, borderRadius: Kose.tam, overflow: 'hidden' },
  ana: { boxShadow: `0px 0px 18px 0px ${Brand.parilti}` },
  anaKapali: { backgroundColor: Brand.surfaceRaised, boxShadow: 'none' },
  ikinci: { borderWidth: 1, borderColor: Brand.kenarGuclu, backgroundColor: Brand.surface },
  tehlike: { borderWidth: 1, borderColor: Brand.pinkLine },
  metin: { paddingHorizontal: Bosluk.b10 },
  cizgiKapali: { borderColor: Brand.disabledLine },
  basili: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  zeminBasili: { backgroundColor: Brand.surfaceRaised },
  ikon: { zIndex: 1 },
  etiket: { flexShrink: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, letterSpacing: -0.2 },
  soluk: { opacity: 0.5 },
});
