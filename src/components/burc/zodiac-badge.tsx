import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ZODIAC_PATHS } from '@/components/burc/zodiac-icon-data';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { zodiacFromBirthDate, type ZodiacSignId } from '@/lib/zodiac';

/** Burç simgesi: sarı çizgi (marka). */
export function ZodiacIcon({ sign, size = 20, color = Brand.yellow }: { sign: ZodiacSignId; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {ZODIAC_PATHS[sign].map((d, i) => (
        <Path key={i} d={d} />
      ))}
    </Svg>
  );
}

/**
 * Profilde burç rozeti: siyah zemin, sarı çerçeve, sarı simge + burç adı.
 * Doğum tarihi yoksa (ya da gizlenmişse: birthDate'e null verilir) hiçbir şey çizmez.
 */
export function ZodiacBadge({
  birthDate,
  testID = 'burc-rozet',
  align = 'center',
}: {
  birthDate: string | null | undefined;
  testID?: string;
  /** Rozetin yatay hizası (varsayılan ortada). */
  align?: 'center' | 'flex-start';
}) {
  const sign = zodiacFromBirthDate(birthDate);
  if (!sign) return null;
  return (
    <View style={[styles.badge, { alignSelf: align }]} testID={testID} accessible accessibilityLabel={`${sign.name} burcu`}>
      <View style={styles.iconWrap}>
        <ZodiacIcon sign={sign.id} size={16} color={Brand.black} />
      </View>
      <Text style={styles.name} maxFontSizeMultiplier={1.3}>
        {sign.name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'center',
    backgroundColor: Brand.black,
    borderColor: Brand.yellow,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingLeft: 4,
    paddingRight: 14,
    paddingVertical: 4,
    marginTop: 4,
  },
  iconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Brand.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.yellow, letterSpacing: 0.3 },
});
