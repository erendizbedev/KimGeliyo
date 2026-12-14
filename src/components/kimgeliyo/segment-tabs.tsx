import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { sesCal } from '@/lib/ses';

export type SegmentOption<K extends string> = { key: K; label: string; testID?: string };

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
  /** 'cizgi': düz yazı sekmeler, seçili olan sarı ve altı çizgili (profil, Tasarım 2). */
  variant?: 'hap' | 'cizgi';
}) {
  const cizgi = variant === 'cizgi';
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
  segment: { flexDirection: 'row', backgroundColor: Brand.surface, borderRadius: 16, borderWidth: 1, borderColor: Brand.line, padding: 4, gap: 4, marginTop: 18, marginBottom: 8 },
  segBtn: { flex: 1, minHeight: TOUCH_MIN - 4, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  segOn: { backgroundColor: Brand.yellow },
  line: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: Brand.line, marginTop: 12, marginBottom: 4 },
  lineBtn: { flex: 1, minHeight: TOUCH_MIN - 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  lineOn: { borderBottomColor: Brand.yellow },
  segText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin },
});
