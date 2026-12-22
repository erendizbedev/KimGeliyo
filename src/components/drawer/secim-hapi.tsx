import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';

export type Secim<T extends string> = {
  anahtar: T;
  etiket: string;
  testID?: string;
  /** Ekran okuyucu için açık ad (ör. "Yazı boyutu: Büyük"); verilmezse `etiket`. */
  erisim?: string;
  /** Yazının üstünde küçük örnek (ör. "Aa"); seçili olup olmadığı verilir. */
  ust?: (acik: boolean) => ReactNode;
};

/**
 * Yan yana tek seçim (Ayarlar: yazı boyutu, gizlilik; Bize ulaşın: konu). Görünüm SegmentHap ile aynı dildir;
 * fark: sekme değil form seçimi olduğu için radiogroup/radio, yazı dar ekranda ikinci satıra iner.
 */
export function SecimHapi<T extends string>({ secenekler, secili, onSec, etiket }: { secenekler: readonly Secim<T>[]; secili: T; onSec: (anahtar: T) => void; etiket: string }) {
  return (
    <View style={styles.kap} accessibilityRole="radiogroup" accessibilityLabel={etiket}>
      {secenekler.map((s) => {
        const acik = s.anahtar === secili;
        return (
          <Pressable
            key={s.anahtar}
            testID={s.testID}
            onPress={() => onSec(s.anahtar)}
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityRole="radio"
            accessibilityLabel={s.erisim ?? s.etiket}
            accessibilityState={{ checked: acik, selected: acik }}
            style={({ pressed }) => [styles.parca, acik && styles.secili, pressed && !acik && styles.basili]}>
            {s.ust?.(acik)}
            <Text style={[styles.yazi, { color: acik ? Brand.koyuYazi : Brand.text }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.2}>
              {s.etiket}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  kap: { flexDirection: 'row', padding: Bosluk.b4, gap: Bosluk.b4, borderRadius: Kose.k24, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface },
  parca: { flex: 1, minWidth: 0, minHeight: TOUCH_MIN, borderRadius: Kose.k20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Bosluk.b4, paddingVertical: Bosluk.b6 },
  secili: { backgroundColor: Brand.lavanta },
  basili: { backgroundColor: Brand.surfaceRaised },
  yazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.metin, textAlign: 'center' },
});
