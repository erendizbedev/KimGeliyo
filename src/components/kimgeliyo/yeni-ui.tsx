import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import type { PersonSummary } from '@/lib/people-service';

/**
 * Yeni-1 ("Sakin Gece") ekran 10-15 ortak parçaları: yüzey kart (odak kartı sarı çerçeveli),
 * büyük harfli kart etiketi, üst üste avatar yığını, ince ilerleme çubuğu ve halka.
 */
export function YeniKart({ children, odak, style, testID }: { children: ReactNode; odak?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <View style={[styles.kart, odak && styles.odak, style]} testID={testID}>
      {children}
    </View>
  );
}

/** Kart üstündeki büyük harfli etiket ("NE İÇİN?"); sağda isteğe bağlı sarı bilgi ya da bağlantı. */
export function KartEtiketi({ children, sag, sari, onSag, sagTestID }: { children: string; sag?: string; sari?: boolean; onSag?: () => void; sagTestID?: string }) {
  return (
    <View style={styles.etiketSatir}>
      <Text style={[styles.etiket, sari && { color: Brand.yellow }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>
        {children.toLocaleUpperCase('tr')}
      </Text>
      {sag ? (
        <Pressable disabled={!onSag} onPress={onSag} testID={sagTestID} accessibilityRole={onSag ? 'button' : 'text'} hitSlop={12} style={styles.sagDokun}>
          <Text style={styles.sag} numberOfLines={1} maxFontSizeMultiplier={1.15}>
            {sag}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Üst üste avatarlar (32-40); en fazla `en` kişi. */
export function AvatarYigini({ kisiler, boy = 40, en = 4, halka = Brand.yellowDark }: { kisiler: readonly Pick<PersonSummary, 'id' | 'full_name' | 'avatar_url'>[]; boy?: number; en?: number; halka?: string }) {
  if (!kisiler.length) return null;
  return (
    <View style={{ flexDirection: 'row' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {kisiler.slice(0, en).map((p, i) => (
        <View key={p.id} style={[styles.yiginAv, { borderRadius: boy / 2 + 2, borderColor: halka, marginLeft: i ? -boy * 0.25 : 0 }]}>
          <UyeAvatar person={p} size={boy} />
        </View>
      ))}
    </View>
  );
}

/** İnce ilerleme çubuğu (0-1). */
export function IlerlemeCubugu({ oran, renk = Brand.yellow, zemin = Brand.surfaceRaised, kalinlik = 6 }: { oran: number; renk?: string; zemin?: string; kalinlik?: number }) {
  const o = Math.max(0, Math.min(1, oran));
  return (
    <View style={{ height: kalinlik, borderRadius: kalinlik / 2, backgroundColor: zemin, overflow: 'hidden' }}>
      <View style={{ width: `${o * 100}%`, height: kalinlik, borderRadius: kalinlik / 2, backgroundColor: renk }} />
    </View>
  );
}

/** Yuvarlak ilerleme halkası; ortasına `children` gelir. */
export function IlerlemeHalkasi({ oran, boy, kalinlik, children }: { oran: number; boy: number; kalinlik: number; children?: ReactNode }) {
  const r = (boy - kalinlik) / 2;
  const cevre = 2 * Math.PI * r;
  const o = Math.max(0, Math.min(1, oran));
  return (
    <View style={{ width: boy, height: boy, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={boy} height={boy} style={StyleSheet.absoluteFill}>
        <Circle cx={boy / 2} cy={boy / 2} r={r} stroke={Brand.surfaceRaised} strokeWidth={kalinlik} fill="none" />
        {o > 0 ? (
          <Circle
            cx={boy / 2}
            cy={boy / 2}
            r={r}
            stroke={Brand.yellow}
            strokeWidth={kalinlik}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${cevre * o} ${cevre}`}
            transform={`rotate(-90 ${boy / 2} ${boy / 2})`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  kart: { borderRadius: Kose.k20, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface, padding: Bosluk.b16 },
  odak: { borderColor: Brand.yellowDark, backgroundColor: Brand.premiumSurface },
  etiketSatir: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Bosluk.b8, marginBottom: Bosluk.b10 },
  etiket: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1.4, color: Brand.textFaint },
  sagDokun: { minHeight: 24, justifyContent: 'center' },
  sag: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.yellow },
  yiginAv: { borderWidth: 2, backgroundColor: Brand.surface },
});
