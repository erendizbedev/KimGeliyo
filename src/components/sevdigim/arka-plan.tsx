import { useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Brand, PASTEL_GRADYAN } from '@/constants/brand';

/** SVG gradyan kimliği: sayfada aynı bileşen birden çok kez çizilse de karışmaz. */
export function useSvgId(on: string): string {
  return `${on}${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

/** Pastel gradyan durakları (lavanta → şeftali → nane); <LinearGradient> içine `{pastelDuraklar()}` olarak konur. */
export function pastelDuraklar(saydamlik = 1) {
  return [
    <Stop key="0" offset="0" stopColor={PASTEL_GRADYAN[0]} stopOpacity={saydamlik} />,
    <Stop key="1" offset="0.5" stopColor={PASTEL_GRADYAN[1]} stopOpacity={saydamlik} />,
    <Stop key="2" offset="1" stopColor={PASTEL_GRADYAN[2]} stopOpacity={saydamlik} />,
  ];
}

/**
 * Kutuyu kenardan kenara kaplayan SVG. Mutlak konumlu SVG'ye doğrudan "%100" verilirse Android'de kutunun iç boşluğu
 * düşülür ve dolgu sağda/altta eksik kalır; bu yüzden ölçüyü saran View (absoluteFill) belirler.
 */
export function TamDolgu({ children }: { children: ReactNode }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        {children}
      </Svg>
    </View>
  );
}

/**
 * Sevdiğim Tasarım "aurora": ekranın üstünde lavanta, yeşil ve şeftali bulanık ışıklar, aşağı doğru siyaha söner.
 * Ekranın en arkasına (içerikten önce) konur; dokunmayı engellemez.
 */
export function AuroraArkaPlan({ yukseklik = 420 }: { yukseklik?: number }) {
  const id = useSvgId('aurora');
  return (
    <View pointerEvents="none" style={[styles.kutu, { height: yukseklik }]}>
      <Svg width="100%" height="100%" viewBox="0 0 400 420" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={`${id}l`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={Brand.auroraLavanta} stopOpacity={0.95} />
            <Stop offset="1" stopColor={Brand.auroraLavanta} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}y`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={Brand.auroraYesil} stopOpacity={0.9} />
            <Stop offset="1" stopColor={Brand.auroraYesil} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}s`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={Brand.auroraSeftali} stopOpacity={0.75} />
            <Stop offset="1" stopColor={Brand.auroraSeftali} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={Brand.black} stopOpacity={0} />
            <Stop offset="0.55" stopColor={Brand.black} stopOpacity={0.15} />
            <Stop offset="1" stopColor={Brand.black} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Ellipse cx={70} cy={40} rx={260} ry={210} fill={`url(#${id}l)`} />
        <Ellipse cx={360} cy={60} rx={230} ry={200} fill={`url(#${id}y)`} />
        <Ellipse cx={230} cy={250} rx={210} ry={120} fill={`url(#${id}s)`} />
        <Rect x={0} y={0} width={400} height={420} fill={`url(#${id}f)`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  kutu: { position: 'absolute', top: 0, left: 0, right: 0 },
});
