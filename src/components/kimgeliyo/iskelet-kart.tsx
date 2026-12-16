import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Brand } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';

/** Hafta şeridindeki gün kutusu sayısı. */
const GUN = 7;

/** Tek iskelet kart (tasarım 34): halka yeri, iki çizgi ve hafta şeridi kutuları. */
function IskeletKart() {
  return (
    <View style={styles.kart}>
      <View style={styles.ust}>
        <View style={styles.halka} />
        <View style={styles.cizgiler}>
          <View style={[styles.cizgi, { width: '78%' }]} />
          <View style={[styles.cizgi, styles.inceCizgi, { width: '55%' }]} />
        </View>
      </View>
      <View style={styles.gunler}>
        {Array.from({ length: GUN }, (_, i) => (
          <View key={i} style={styles.gun} />
        ))}
      </View>
    </View>
  );
}

/**
 * Ana sayfa yüklenirken 3 iskelet kart. Hafif nefes alan saydamlık (Reanimated);
 * sistemde "hareketi azalt" açıksa durağan kalır.
 */
export function AnaSayfaIskelet({ adet = 3 }: { adet?: number }) {
  const azalt = useReducedMotion();
  const saydam = useSharedValue(1);
  useEffect(() => {
    if (azalt) {
      saydam.value = 1;
      return;
    }
    saydam.value = withRepeat(withTiming(0.55, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true);
    return () => cancelAnimation(saydam);
  }, [azalt, saydam]);
  const stil = useAnimatedStyle(() => ({ opacity: saydam.value }));

  return (
    <Animated.View style={[styles.kok, stil]} accessible accessibilityRole="progressbar" accessibilityLabel="Buluşmalar yükleniyor" testID="ana-sayfa-iskelet">
      {Array.from({ length: adet }, (_, i) => (
        <IskeletKart key={i} />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  kok: { gap: Bosluk.b14, marginTop: Bosluk.b18 },
  kart: { backgroundColor: Brand.surface, borderRadius: Kose.k12, padding: Bosluk.b16, gap: Bosluk.b18 },
  ust: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b16 },
  halka: { width: 56, height: 56, borderRadius: 28, borderWidth: 5, borderColor: Brand.surfaceRaised },
  cizgiler: { flex: 1, gap: Bosluk.b12 },
  cizgi: { height: 14, borderRadius: 7, backgroundColor: Brand.surfaceRaised },
  inceCizgi: { height: 10, borderRadius: 5 },
  gunler: { flexDirection: 'row', gap: Bosluk.b6 },
  gun: { flex: 1, height: 40, borderRadius: Kose.k12, backgroundColor: Brand.surfaceRaised },
});
