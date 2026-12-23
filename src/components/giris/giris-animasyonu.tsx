import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, Keyframe, SlideInRight, SlideOutLeft, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { AvatarDizisi, EtkinlikIkonu, Hap } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { olcekli } from '@/lib/arayuz-olcegi';
import {
  KART_SURESI_MS,
  ORNEK_DAVETLER,
  ornekAdlar,
  PIKSEL_SIRASI,
  YUVA_ARALIGI_MS,
  YUVA_SAYISI,
  YUVA_SURESI_MS,
  yuvaIkonu,
} from '@/lib/giris-animasyon';

/** assets/images/etkinlik-3d içindeki 12 ikon (giris-animasyon.ts IKON_SAYISI). */
const IKONLAR: readonly number[] = [
  require('@/assets/images/etkinlik-3d/kahvalti.png'),
  require('@/assets/images/etkinlik-3d/dogum-gunu.png'),
  require('@/assets/images/etkinlik-3d/spor-hali-saha.png'),
  require('@/assets/images/etkinlik-3d/kahve.png'),
  require('@/assets/images/etkinlik-3d/sinema.png'),
  require('@/assets/images/etkinlik-3d/konser.png'),
  require('@/assets/images/etkinlik-3d/parti.png'),
  require('@/assets/images/etkinlik-3d/piknik.png'),
  require('@/assets/images/etkinlik-3d/oyun-gecesi.png'),
  require('@/assets/images/etkinlik-3d/yemek.png'),
  require('@/assets/images/etkinlik-3d/dugun.png'),
  require('@/assets/images/etkinlik-3d/seyahat.png'),
];

/** Yay üzerindeki yuvalar: kenardakiler küçük, aşağıda ve eğik; ortadaki en büyük ve en üstte. */
const YUVALAR = [
  { boyut: 58, aci: -14, ust: 46 },
  { boyut: 74, aci: -7, ust: 18 },
  { boyut: 92, aci: 0, ust: 0 },
  { boyut: 74, aci: 7, ust: 18 },
  { boyut: 58, aci: 14, ust: 46 },
] as const;

const SURE = 480;
/** Her yuvanın kendi geçişi: dönerek, yukarıdan düşerek (hafif sekme), piksel piksel, büyüyerek, aşağıdan kayarak. */
const GIRISLER = [
  new Keyframe({
    0: { opacity: 0, transform: [{ perspective: 500 }, { rotateY: '90deg' }] },
    100: { opacity: 1, transform: [{ perspective: 500 }, { rotateY: '0deg' }] },
  }).duration(SURE),
  new Keyframe({
    0: { opacity: 0, transform: [{ translateY: -44 }] },
    55: { opacity: 1, transform: [{ translateY: 6 }] },
    78: { opacity: 1, transform: [{ translateY: -3 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }] },
  }).duration(SURE + 120),
  FadeIn.duration(120),
  new Keyframe({
    0: { opacity: 0, transform: [{ scale: 0.25 }] },
    75: { opacity: 1, transform: [{ scale: 1.08 }] },
    100: { opacity: 1, transform: [{ scale: 1 }] },
  }).duration(SURE),
  new Keyframe({
    0: { opacity: 0, transform: [{ translateY: 34 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }] },
  }).duration(SURE),
] as const;
const PIKSEL_YUVASI = 2;

/** İşletim sisteminin "hareketi azalt" ayarı (değişince güncellenir). Bilinene kadar sade sürüm. */
function useHareketAzalt(): boolean {
  const [azalt, setAzalt] = useState(true);
  useEffect(() => {
    let canli = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => canli && setAzalt(v))
      .catch(() => canli && setAzalt(false));
    const abone = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => setAzalt(v));
    return () => {
      canli = false;
      abone.remove();
    };
  }, []);
  return azalt;
}

/** "Piksel piksel" belirme: 4x4 örtü hücreleri karışık sırayla kalkar. */
function PikselHucre({ sira, boyut }: { sira: number; boyut: number }) {
  const o = useSharedValue(1);
  useEffect(() => {
    o.set(withDelay(PIKSEL_SIRASI.indexOf(sira) * 32, withTiming(0, { duration: 40 })));
  }, [o, sira]);
  const stil = useAnimatedStyle(() => ({ opacity: o.get() }));
  const h = boyut / 4;
  return <Animated.View style={[styles.hucre, { width: h + 0.5, height: h + 0.5, left: (sira % 4) * h, top: Math.floor(sira / 4) * h }, stil]} />;
}

function Yuva({ yuva, hareketli }: { yuva: number; hareketli: boolean }) {
  const [adim, setAdim] = useState(0);
  useEffect(() => {
    if (!hareketli) return;
    let aralik: ReturnType<typeof setInterval> | undefined;
    const ilk = setTimeout(() => {
      setAdim((a) => a + 1);
      aralik = setInterval(() => setAdim((a) => a + 1), YUVA_SURESI_MS);
    }, YUVA_SURESI_MS + yuva * YUVA_ARALIGI_MS);
    return () => {
      clearTimeout(ilk);
      if (aralik) clearInterval(aralik);
    };
  }, [hareketli, yuva]);

  const y = YUVALAR[yuva];
  const b = olcekli({ width: y.boyut, height: y.boyut });
  const kose = b.width * 0.26;
  const ikon = IKONLAR[yuvaIkonu(yuva, adim, IKONLAR.length)];
  const piksel = hareketli && yuva === PIKSEL_YUVASI && adim > 0;
  return (
    <View style={[b, { marginTop: olcekli({ marginTop: y.ust }).marginTop, transform: [{ rotate: `${y.aci}deg` }] }]}>
      <Animated.View
        key={adim}
        entering={hareketli && adim > 0 ? GIRISLER[yuva] : undefined}
        exiting={hareketli ? FadeOut.duration(220) : undefined}
        style={[StyleSheet.absoluteFill, styles.ikon, { borderRadius: kose }]}>
        <Image source={ikon} style={[b, { borderRadius: kose }]} contentFit="cover" accessibilityIgnoresInvertColors />
        {piksel ? PIKSEL_SIRASI.map((s) => <PikselHucre key={s} sira={s} boyut={b.width} />) : null}
      </Animated.View>
    </View>
  );
}

/** Üstte yay üzerinde 5 ikon yuvası; her yuva kendi geçişiyle 12 ikon arasında döner. */
export function IkonYayi() {
  const hareketli = !useHareketAzalt();
  return (
    <View style={styles.yay} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: YUVA_SAYISI }, (_, i) => (
        <Yuva key={i} yuva={i} hareketli={hareketli} />
      ))}
    </View>
  );
}

/** Sloganın altında ~2,4 sn'de bir yana kayarak değişen örnek davet kartı. */
export function OrnekDavetKarti() {
  const hareketli = !useHareketAzalt();
  const [sira, setSira] = useState(0);
  useEffect(() => {
    if (!hareketli) return;
    const aralik = setInterval(() => setSira((s) => s + 1), KART_SURESI_MS);
    return () => clearInterval(aralik);
  }, [hareketli]);
  const d = ORNEK_DAVETLER[sira % ORNEK_DAVETLER.length];
  return (
    <View style={styles.kartAlani} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View
        key={sira}
        entering={hareketli && sira > 0 ? SlideInRight.duration(380) : undefined}
        exiting={hareketli ? SlideOutLeft.duration(380) : undefined}
        style={styles.kart}>
        <View style={styles.kartUst}>
          <EtkinlikIkonu reason={d.reason} boyut={40} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.kartBaslik} numberOfLines={1}>
              {d.baslik}
            </Text>
            <Text style={styles.kartAlt} numberOfLines={1}>
              {d.zamanYer}
            </Text>
          </View>
        </View>
        <View style={styles.kartAlt2}>
          <AvatarDizisi adlar={ornekAdlar(d.gelen)} en={3} boyut={36} />
          <Hap etiket={`${d.gelen} kişi geliyor`} ton="nane" tur="cerceve" />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  yay: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: Bosluk.b6, minHeight: 150 },
  ikon: { overflow: 'hidden', backgroundColor: Brand.surfaceRaised },
  hucre: { position: 'absolute', backgroundColor: Brand.surfaceRaised },
  kartAlani: { height: 124, marginTop: Bosluk.b20, overflow: 'hidden' },
  kart: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    gap: Bosluk.b10,
    paddingHorizontal: Bosluk.b14,
    borderRadius: Kose.k20,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  kartUst: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  kartBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  kartAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: Bosluk.b2 },
  kartAlt2: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
