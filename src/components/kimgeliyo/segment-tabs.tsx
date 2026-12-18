import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { sesCal } from '@/lib/ses';
import { Bosluk, Kose } from '@/constants/olcu';

export type SegmentOption<K extends string> = { key: K; label: string; testID?: string; /** Yalnızca 'kutu': etiketin yanındaki sayı (0 ise gizli). */ count?: number; /** Yalnızca 'yeni': etiketin sağ üstünde sarı nokta (yeni istek/davet). */ nokta?: boolean };

/**
 * Sayfa içi küçük sekme düğmeleri (Yerleşim 3): sayfadaki bölümlerden yalnızca seçili olan görünür,
 * böylece her sekme ekrana sığar. Görünüm gizlilik seçicisiyle (takip-ui) aynı.
 */
export function SegmentTabs<K extends string>({
  options,
  value,
  onChange,
  testID,
  variant = 'hap',
}: {
  options: readonly SegmentOption<K>[];
  value: K;
  onChange: (k: K) => void;
  testID?: string;
  /**
   * 'cizgi': düz yazı sekmeler, seçili olan sarı ve altı çizgili (profil, Tasarım 2).
   * 'kutu': ayrı kutular, seçili olan dolu sarı; sayı yuvarlakta (Etkinlikler, tasarım 21).
   */
  variant?: 'hap' | 'cizgi' | 'kutu' | 'yeni';
}) {
  const cizgi = variant === 'cizgi';
  if (variant === 'yeni') {
    // Yeni-1 (Etkinlikler, Arkadaşlar): tek çerçeve; seçili parça yükseltilmiş, altında kısa sarı çizgi.
    return (
      <View style={styles.yeni} accessibilityRole="tablist" testID={testID}>
        {options.map((o) => {
          const on = o.key === value;
          return (
            <Pressable
              key={o.key}
              testID={o.testID}
              onPress={() => {
                sesCal('sekme_gecis');
                onChange(o.key);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={o.count ? `${o.label}, ${o.count}` : o.label}
              style={({ pressed }) => [styles.yeniBtn, on && styles.yeniOn, pressed && { opacity: 0.85 }]}>
              <View>
                <Text style={[styles.yeniText, { color: on ? Brand.text : Brand.textMuted }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                  {o.label}
                  {o.count ? ` ${o.count}` : ''}
                </Text>
                {o.nokta ? <View style={styles.yeniNokta} /> : null}
              </View>
              {on ? <View style={styles.yeniCizgi} /> : null}
            </Pressable>
          );
        })}
      </View>
    );
  }
  if (variant === 'kutu') {
    return (
      <View style={styles.kutular} accessibilityRole="tablist" testID={testID}>
        {options.map((o) => {
          const on = o.key === value;
          return (
            <Pressable
              key={o.key}
              testID={o.testID}
              onPress={() => {
                sesCal('sekme_gecis');
                onChange(o.key);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={o.count ? `${o.label}, ${o.count}` : o.label}
              style={({ pressed }) => [styles.kutu, on && styles.kutuOn, pressed && { opacity: 0.85 }]}>
              <Text style={[styles.kutuText, { color: on ? Brand.black : Brand.text }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {o.label}
              </Text>
              {o.count ? (
                <View style={[styles.sayi, { backgroundColor: on ? Brand.black : Brand.surfaceRaised }]}>
                  <Text style={[styles.sayiText, { color: on ? Brand.yellow : Brand.textMuted }]} maxFontSizeMultiplier={1.1}>
                    {o.count}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <View style={cizgi ? styles.line : styles.segment} accessibilityRole="tablist" testID={testID}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            testID={o.testID}
            onPress={() => {
              sesCal('sekme_gecis');
              onChange(o.key);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={cizgi ? [styles.lineBtn, on && styles.lineOn] : [styles.segBtn, on && styles.segOn]}>
            <Text
              style={[styles.segText, { color: cizgi ? (on ? Brand.yellow : Brand.textMuted) : on ? Brand.black : Brand.text }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** "Davetler (2)" gibi: sayı varsa parantezle. */
export const withCount = (label: string, n: number) => (n ? `${label} (${n})` : label);

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', backgroundColor: Brand.surface, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, padding: Bosluk.b4, gap: Bosluk.b4, marginTop: Bosluk.b18, marginBottom: Bosluk.b8 },
  segBtn: { flex: 1, minHeight: TOUCH_MIN - 4, borderRadius: Kose.k12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Bosluk.b4 },
  segOn: { backgroundColor: Brand.yellow },
  line: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: Brand.line, marginTop: Bosluk.b12, marginBottom: Bosluk.b4 },
  lineBtn: { flex: 1, minHeight: TOUCH_MIN - 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Bosluk.b4, borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  lineOn: { borderBottomColor: Brand.yellow },
  yeni: { flexDirection: 'row', gap: Bosluk.b4, padding: Bosluk.b4, marginTop: Bosluk.b16, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.black },
  yeniBtn: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Kose.k12 },
  yeniOn: { backgroundColor: Brand.surfaceRaised, borderWidth: 1, borderColor: Brand.line },
  yeniText: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin },
  yeniNokta: { position: 'absolute', right: -9, top: 0, width: 7, height: 7, borderRadius: Kose.k4, backgroundColor: Brand.yellow },
  yeniCizgi: { position: 'absolute', bottom: 6, width: 22, height: 3, borderRadius: 2, backgroundColor: Brand.yellow },
  kutular: { flexDirection: 'row', gap: Bosluk.b6, marginTop: Bosluk.b12, marginBottom: Bosluk.b6 },
  kutu: {
    flex: 1,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: Bosluk.b4,
    borderRadius: Kose.k12,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  kutuOn: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  kutuText: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk },
  sayi: { minWidth: 20, height: 20, borderRadius: Kose.k12, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  sayiText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.etiket },
  segText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin },
});
