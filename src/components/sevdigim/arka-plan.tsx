import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stop } from 'react-native-svg';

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

/** Pastel gradyan, telefonun kendi çizimiyle (`backgroundImage`): SVG gibi her kart için ayrı resim belleği tutmaz. */
const pastelGradyan = (yon: 'to right' | 'to bottom right') => `linear-gradient(${yon}, ${PASTEL_GRADYAN[0]} 0%, ${PASTEL_GRADYAN[1]} 50%, ${PASTEL_GRADYAN[2]} 100%)`;
const PASTEL = { yatay: pastelGradyan('to right'), capraz: pastelGradyan('to bottom right') } as const;

/** Kutuyu kenardan kenara kaplayan pastel gradyan dolgu (düğme, gradyan kenarlı kart, + düğmesi). */
export function PastelDolgu({ yaricap, yon }: { yaricap: number; yon: keyof typeof PASTEL }) {
  return <View style={[StyleSheet.absoluteFill, { borderRadius: yaricap, backgroundImage: PASTEL[yon] }]} pointerEvents="none" />;
}

/** Üç bulanık ışık (lavanta, yeşil, şeftali) ve en üstte siyaha sönüş; ölçüler kutuya oranlı (tasarım 400×420). */
const AURORA = [
  `linear-gradient(to bottom, ${Brand.black}00 0%, ${Brand.black}26 55%, ${Brand.black}FF 100%)`,
  `radial-gradient(52.5% 28.57% at 57.5% 59.52%, ${Brand.auroraSeftali}BF 0%, ${Brand.auroraSeftali}00 100%)`,
  `radial-gradient(57.5% 47.62% at 90% 14.29%, ${Brand.auroraYesil}E6 0%, ${Brand.auroraYesil}00 100%)`,
  `radial-gradient(65% 50% at 17.5% 9.52%, ${Brand.auroraLavanta}F2 0%, ${Brand.auroraLavanta}00 100%)`,
].join(', ');

/**
 * Sevdiğim Tasarım "aurora": ekranın üstünde lavanta, yeşil ve şeftali bulanık ışıklar, aşağı doğru siyaha söner.
 * Ekranın en arkasına (içerikten önce) konur; dokunmayı engellemez.
 */
export function AuroraArkaPlan({ yukseklik = 420 }: { yukseklik?: number }) {
  return <View pointerEvents="none" style={[styles.kutu, { height: yukseklik, backgroundImage: AURORA }]} />;
}

const styles = StyleSheet.create({
  kutu: { position: 'absolute', top: 0, left: 0, right: 0 },
});
