import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ZODIAC_PATHS } from '@/components/burc/zodiac-icon-data';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { zodiacFromBirthDate, type ZodiacSignId } from '@/lib/zodiac';
import { Bosluk, Kose } from '@/constants/olcu';

/** Burç madalyonunun rengi: elemente göre (ateş, toprak, hava, su). */
const ELEMENT_RENGI: Record<ZodiacSignId, string> = {
  aries: '#FF8A3D',
  leo: '#FF8A3D',
  sagittarius: '#FF8A3D',
  taurus: '#3DD68C',
  virgo: '#3DD68C',
  capricorn: '#3DD68C',
  gemini: '#4DA3FF',
  libra: '#4DA3FF',
  aquarius: '#4DA3FF',
  cancer: '#A983FF',
  scorpio: '#A983FF',
  pisces: '#A983FF',
};

/** Madalyon içindeki koyu çizgi rengi (zemin rengi). */
const KOYU = '#1A1816';

/** Burç simgesi: çizgi ikon (varsayılan renk marka vurgusu). */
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
 * Profilde burç rozeti, "Renkli madalyon" stilinde küçük bir etiket: elementin renginde dolu
 * yuvarlak içinde koyu burç simgesi, yanında burç adı.
 * Doğum tarihi yoksa (ya da gizlenmişse: birthDate'e null verilir) hiçbir şey çizmez.
 */
export function ZodiacBadge({
  birthDate,
  testID = 'burc-rozet',
  align = 'center',
  satirIci,
}: {
  birthDate: string | null | undefined;
  testID?: string;
  /** Rozetin yatay hizası (varsayılan ortada). */
  align?: 'center' | 'flex-start';
  /** Rozet satırında (9.12): üst boşluk yok, diğer rozetlerle aynı hizada. */
  satirIci?: boolean;
}) {
  const sign = zodiacFromBirthDate(birthDate);
  if (!sign) return null;
  return (
    <View style={[styles.badge, { alignSelf: align }, satirIci && { marginTop: 0 }]} testID={testID} accessible accessibilityLabel={`${sign.name} burcu`}>
      <View style={[styles.iconWrap, { backgroundColor: ELEMENT_RENGI[sign.id] }]}>
        <ZodiacIcon sign={sign.id} size={15} color={KOYU} />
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
    gap: Bosluk.b6,
    alignSelf: 'center',
    backgroundColor: Brand.surfaceRaised,
    borderRadius: Kose.tam,
    paddingLeft: 3,
    paddingRight: Bosluk.b10,
    paddingVertical: 3,
    marginTop: Bosluk.b6,
  },
  iconWrap: {
    width: 24,
    height: 24,
    borderRadius: Kose.k12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.text },
});
