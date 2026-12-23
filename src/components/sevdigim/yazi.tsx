import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Text as SvgText } from 'react-native-svg';

import { pastelDuraklar, useSvgId } from '@/components/sevdigim/arka-plan';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { olcekli, YUKSEK_KONTRAST } from '@/lib/arayuz-olcegi';

/** Logo yazısı "KimGeliyo?": Inter Bold; Kim krem, Geliyo sarı, ? krem. */
export function LogoYazi({ boyut = Yazi.sayfa, style }: { boyut?: number; style?: StyleProp<ViewStyle> }) {
  const yazi = olcekli({ fontSize: boyut, lineHeight: Math.round(boyut * 1.25) });
  return (
    <View style={style} accessible accessibilityRole="header" accessibilityLabel="KimGeliyo?">
      <Text style={[styles.logo, yazi]} maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        Kim<Text style={styles.logoSari}>Geliyo</Text>?
      </Text>
    </View>
  );
}

/** Inter yazı tipinde taban çizgisinin satır içindeki yeri (yükselen 0.969, inen 0.242). */
const tabanCizgisi = (satir: number, boyut: number) => satir / 2 + 0.363 * boyut;

/**
 * Pastel gradyanla dolu yazı (büyük sayılar, geri sayım "2 gün 4 saat", "1.240").
 * Görünmez bir Text ile ölçülür, üstüne aynı boyda SVG yazı çizilir. Yüksek kontrastta düz açık renk.
 */
export function GradyanYazi({
  children,
  boyut = Yazi.sayac,
  font = BrandFonts.bold,
  testID,
  style,
}: {
  children: string;
  /** Tasarımdaki yazı boyu (ölçeklenmeden önce). */
  boyut?: number;
  font?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const id = useSvgId('gyazi');
  const { fontSize, lineHeight } = olcekli({ fontSize: boyut, lineHeight: Math.round(boyut * 1.2) });
  const [olcu, setOlcu] = useState({ w: 0, h: 0 });
  // Yüksek kontrastta gradyan yazı yerine düz açık renk.
  if (YUKSEK_KONTRAST)
    return (
      <View style={style} testID={testID}>
        <Text allowFontScaling={false} style={{ fontFamily: font, fontSize, lineHeight, color: Brand.text }}>
          {children}
        </Text>
      </View>
    );
  return (
    <View style={style} testID={testID} accessible accessibilityLabel={children}>
      <Text
        allowFontScaling={false}
        style={{ fontFamily: font, fontSize, lineHeight, color: Brand.black, opacity: 0 }}
        onLayout={(e) => setOlcu({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {children}
      </Text>
      {olcu.w > 0 ? (
        <Svg width={olcu.w} height={olcu.h} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2={olcu.w} y2="0" gradientUnits="userSpaceOnUse">
              {pastelDuraklar()}
            </LinearGradient>
          </Defs>
          <SvgText x={0} y={tabanCizgisi(lineHeight, fontSize)} fill={`url(#${id})`} fontFamily={font} fontSize={fontSize}>
            {children}
          </SvgText>
        </Svg>
      ) : null}
    </View>
  );
}

/** Büyük sayfa başlığı (Inter Bold ~36) + isteğe bağlı gri alt yazı; sağda isteğe bağlı düğme. */
export function SayfaBasligi({
  baslik,
  alt,
  sag,
  ust,
  tekSatir,
}: {
  baslik: string;
  alt?: string;
  sag?: ReactNode;
  /** Başlığın üstünde (ör. LogoYazi). */
  ust?: ReactNode;
  /** Başlık tek satıra sığsın (gerekirse yazı küçülür; ana sayfa selamı). */
  tekSatir?: boolean;
}) {
  return (
    <View style={styles.sayfa}>
      {ust}
      <View style={styles.sayfaSatir}>
        <Text
          style={styles.sayfaBaslik}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.15}
          {...(tekSatir ? { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.6 } : {})}>
          {baslik}
        </Text>
        {sag}
      </View>
      {alt ? (
        <Text style={styles.sayfaAlt} maxFontSizeMultiplier={1.3}>
          {alt}
        </Text>
      ) : null}
    </View>
  );
}

/** Bölüm başlığı: solda başlık, sağda lavanta "Tümü" bağlantısı. */
export function BolumBasligi({ baslik, tumu = 'Tümü', onTumu, testID }: { baslik: string; tumu?: string; onTumu?: () => void; testID?: string }) {
  return (
    <View style={styles.bolum}>
      <Text style={styles.bolumBaslik} accessibilityRole="header" numberOfLines={2} maxFontSizeMultiplier={1.25}>
        {baslik}
      </Text>
      {onTumu ? (
        <Pressable testID={testID} onPress={onTumu} hitSlop={14} accessibilityRole="link" accessibilityLabel={`${baslik}: ${tumu}`} style={styles.tumu}>
          <Text style={styles.tumuYazi} numberOfLines={1} maxFontSizeMultiplier={1.2}>{tumu}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { fontFamily: BrandFonts.bold, color: Brand.text, letterSpacing: -0.3 },
  logoSari: { color: Brand.logoSari },
  sayfa: { gap: Bosluk.b4, marginBottom: Bosluk.b14 },
  sayfaSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  sayfaBaslik: { flex: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.sayfaBaslik, lineHeight: 36, letterSpacing: -0.6, color: Brand.text },
  sayfaAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, lineHeight: 21, color: Brand.textMuted },
  bolum: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32, marginTop: Bosluk.b18, marginBottom: Bosluk.b10 },
  bolumBaslik: { flex: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, lineHeight: 24, color: Brand.text, letterSpacing: -0.3 },
  tumu: { justifyContent: 'center', paddingLeft: Bosluk.b12 },
  tumuYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, color: Brand.lavanta },
});
