import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { BrandFonts } from '@/constants/brand';
import { Marka } from '@/constants/marka';

/** Logo harfleri ve renkleri (seçim-4): Kim krem, Geliyo sarı, ? krem. */
const HARFLER: { h: string; renk: string }[] = [...'Kim'].map((h): { h: string; renk: string } => ({ h, renk: Marka.krem }))
  .concat([...'Geliyo'].map((h) => ({ h, renk: Marka.sari })))
  .concat([{ h: '?', renk: Marka.krem }]);

const TOPLAM = 3500; // ms
const ARALIK = 200; // harfler arası gecikme
const DUSUS = 900; // bir harfin düşüp sekmesi
const SOLMA_BASI = 3050; // örtü kararmaya başlar
const YUKSEKLIK = 520; // düşüşün başladığı yükseklik
const HARF_BOYU = 60; // logo harf boyu (tasarım 22)

/** Oturum başına bir kez oynar. */
let oynatildi = false;
const testte = typeof process !== 'undefined' && !!process.env?.JEST_WORKER_ID;

/** Tasarım 22: "KimGeliyo?" harf harf tepeden düşer ve sekerek oturur; sonra örtü kalkar. Dokununca atlanır. */
export function DusenHarfler() {
  const azalt = useReducedMotion();
  const [goster, setGoster] = useState(() => !oynatildi && !azalt && !testte);
  const t = useSharedValue(0);

  useEffect(() => {
    if (!goster) return;
    oynatildi = true;
    t.value = withTiming(TOPLAM, { duration: TOPLAM, easing: Easing.linear });
    const zaman = setTimeout(() => setGoster(false), TOPLAM);
    return () => {
      clearTimeout(zaman);
      cancelAnimation(t);
    };
  }, [goster, t]);

  const ortu = useAnimatedStyle(() => ({ opacity: t.value < SOLMA_BASI ? 1 : Math.max(0, 1 - (t.value - SOLMA_BASI) / (TOPLAM - SOLMA_BASI)) }));

  if (!goster) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, stil.ortu, ortu]}>
      <Pressable style={stil.dokun} onPress={() => setGoster(false)} accessibilityRole="button" accessibilityLabel="Açılış animasyonunu geç" testID="acilis-gec">
        <View style={stil.satir}>
          {HARFLER.map((x, i) => (
            <Harf key={i} t={t} sira={i} harf={x.h} renk={x.renk} />
          ))}
        </View>
      </Pressable>
    </Animated.View>
  );
}

function Harf({ t, sira, harf, renk }: { t: SharedValue<number>; sira: number; harf: string; renk: string }) {
  const stilA = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (t.value - sira * ARALIK) / DUSUS));
    return { opacity: p > 0 ? 1 : 0, transform: [{ translateY: -YUKSEKLIK * (1 - Easing.bounce(p)) }] };
  });
  return <Animated.Text style={[stil.harf, { color: renk }, stilA]}>{harf}</Animated.Text>;
}

const stil = StyleSheet.create({
  ortu: { backgroundColor: Marka.siyah, zIndex: 10 },
  dokun: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  satir: { flexDirection: 'row', alignItems: 'flex-end' },
  harf: { fontFamily: BrandFonts.display, fontSize: HARF_BOYU, letterSpacing: 0 },
});
