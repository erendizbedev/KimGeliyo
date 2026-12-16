import { StyleSheet, Text, View } from 'react-native';

import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { countdownParts } from '@/lib/date-utils';
import { Bosluk, Kose } from '@/constants/olcu';

/** Gün / saat / dakika geri sayımı. */
export function Countdown({ target, now }: { target: number; now: number }) {
  const [d, h, m] = countdownParts(target, now);
  return (
    <View style={styles.cd} accessibilityLabel={`${d} gün ${h} saat ${m} dakika kaldı`}>
      {[
        [d, 'gün'],
        [h, 'saat'],
        [m, 'dakika'],
      ].map(([v, u]) => (
        <View key={u} style={styles.cdBox}>
          <Text style={styles.cdNum} maxFontSizeMultiplier={1.2}>
            {v}
          </Text>
          <Text style={styles.cdUnit} maxFontSizeMultiplier={1.2}>
            {u}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  cd: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b14 },
  cdBox: { flex: 1, backgroundColor: Brand.black, borderRadius: Kose.k12, paddingVertical: Bosluk.b10, alignItems: 'center' },
  cdNum: { fontFamily: BrandFonts.headingBold, fontSize: Yazi.sayac, color: Brand.yellow },
  cdUnit: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
});
