import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Brand } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';

/**
 * Yüklenirken gösterilen iskelet: düz "Yükleniyor…" yazısı yerine gelecek satırların soluk yeri (her listede aynı).
 * `tur`: 'satir' = ikon/avatar + iki çizgi (listeler) · 'kart' = büyük kart (ana sayfa, etkinlik detayı).
 * Hafif nefes alan saydamlık; sistemde "hareketi azalt" açıksa durağan kalır.
 */
export function ListeIskelet({ adet = 4, tur = 'satir', etiket = 'Yükleniyor', testID }: { adet?: number; tur?: 'satir' | 'kart'; etiket?: string; testID?: string }) {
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
    <Animated.View style={[styles.kok, stil]} accessible accessibilityRole="progressbar" accessibilityLabel={etiket} testID={testID}>
      {Array.from({ length: adet }, (_, i) => (
        <View key={i} style={styles.kart}>
          <View style={styles.ust}>
            <View style={styles.ikon} />
            <View style={styles.cizgiler}>
              <View style={[styles.cizgi, { width: i % 2 ? '62%' : '78%' }]} />
              <View style={[styles.cizgi, styles.inceCizgi, { width: i % 2 ? '44%' : '55%' }]} />
            </View>
          </View>
          {tur === 'kart' && i === 0 ? (
            <>
              <View style={[styles.cizgi, styles.kalinCizgi]} />
              <View style={styles.dugme} />
            </>
          ) : null}
        </View>
      ))}
    </Animated.View>
  );
}

/** Ana sayfa yüklenirken: bir büyük kart ve altında satırlar. */
export function AnaSayfaIskelet({ adet = 4 }: { adet?: number }) {
  return <ListeIskelet adet={adet} tur="kart" etiket="Etkinlikler yükleniyor" testID="ana-sayfa-iskelet" />;
}

const styles = StyleSheet.create({
  kok: { gap: Bosluk.b10 },
  kart: { backgroundColor: Brand.surface, borderRadius: Kose.k24, borderWidth: 1, borderColor: Brand.line, padding: Bosluk.b14, gap: Bosluk.b18 },
  ust: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  ikon: { width: 52, height: 52, borderRadius: Kose.k16, backgroundColor: Brand.surfaceRaised },
  cizgiler: { flex: 1, gap: Bosluk.b10 },
  cizgi: { height: 14, borderRadius: 7, backgroundColor: Brand.surfaceRaised },
  inceCizgi: { height: 10, borderRadius: 5 },
  kalinCizgi: { height: 30, width: '70%', borderRadius: Kose.k12 },
  dugme: { height: 48, borderRadius: Kose.k24, backgroundColor: Brand.surfaceRaised },
});
