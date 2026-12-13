import { router } from 'expo-router';
import { useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTikTik } from '@/components/giris/use-tik-tik';
import { Icon } from '@/components/kimgeliyo/icon';
import { Brand, BrandFonts } from '@/constants/brand';
import { Marka } from '@/constants/marka';
import { Yazi } from '@/constants/yazi';

const BAR = 76; // alt menü yüksekliği (güvenli alan hariç)
const BELL = 72; // sarı zil (koyu halka dahil)
const RING = 100; // zilin etrafındaki halka
const RISE = RING / 2; // zilin menünün üstüne taşan kısmı
const CENTER = 112; // ortadaki zil yuvasının genişliği

type Tab = {
  label: string;
  href?: '/etkinlikler' | '/arkadaslar' | '/profil';
  icon: (color: string) => React.ReactNode;
};

const ProfileIcon = (color: string) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
    <Circle cx={12} cy={8} r={4} />
    <Path d="M4 21c0-4 4-7 8-7s8 3 8 7" />
  </Svg>
);

const LEFT: Tab[] = [
  {
    label: 'Ana sayfa',
    icon: (c) => <Icon name="house" size={22} color={c} />,
  },
  {
    label: 'Etkinlikler',
    href: '/etkinlikler',
    icon: (c) => <Icon name="calendar-days" size={22} color={c} />,
  },
];
const RIGHT: Tab[] = [
  {
    label: 'Arkadaşlar',
    href: '/arkadaslar',
    icon: (c) => <Icon name="users" size={22} color={c} />,
  },
  { label: 'Profil', href: '/profil', icon: ProfileIcon },
];

/** Ana ekranın alt menüsü: ortada "Kim Geliyo?" kapı zili (tasarim/buton-v2, seçenek 2). */
export function ZilAltMenu() {
  const insets = useSafeAreaInsets();
  const tikTik = useTikTik();
  const [dalga] = useState(() => new Animated.Value(0));

  const bas = () => {
    tikTik();
    dalga.setValue(0);
    Animated.timing(dalga, {
      toValue: 1,
      duration: 650,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
    router.push('/yeni-etkinlik');
  };

  const tab = (t: Tab) => {
    const active = !t.href;
    const color = active ? Brand.yellow : Brand.textMuted;
    return (
      <Pressable
        key={t.label}
        onPress={t.href ? () => router.push(t.href!) : undefined}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={t.label}
        style={({ pressed }) => [styles.tab, pressed && { opacity: 0.6 }]}>
        {t.icon(color)}
        <Text style={[styles.tabText, { color }]} numberOfLines={1} maxFontSizeMultiplier={1.15}>
          {t.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.tipWrap} pointerEvents="none">
        <View style={styles.tip}>
          <Text style={styles.tipText} maxFontSizeMultiplier={1.15}>
            Zile bas, kim geliyor gör
          </Text>
        </View>
        <View style={styles.tipArrow} />
      </View>

      <View style={{ paddingTop: RISE }}>
        <View style={[styles.bar, { height: BAR + insets.bottom, paddingBottom: insets.bottom }]}>
          {LEFT.map(tab)}
          <View style={{ width: CENTER }} />
          {RIGHT.map(tab)}
        </View>

        {/* Dalga + zil */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.abs,
            styles.ring,
            {
              top: RISE - RING / 2,
              opacity: dalga.interpolate({
                inputRange: [0, 1],
                outputRange: [0.75, 0],
              }),
              transform: [
                {
                  scale: dalga.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.6],
                  }),
                },
              ],
            },
          ]}
        />
        <Pressable
          onPress={bas}
          accessibilityRole="button"
          accessibilityLabel="Kim Geliyo? Yeni buluşma oluştur"
          hitSlop={6}
          style={({ pressed }) => [styles.abs, styles.bell, { top: RISE - BELL / 2 }, pressed && { transform: [{ scale: 0.94 }] }]}>
          <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={Marka.siyah} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M6 9a6 6 0 0 1 12 0c0 6 2 8 2 8H4s2-2 2-8" />
            <Path d="M10 21a2 2 0 0 0 4 0" />
          </Svg>
        </Pressable>
        <Text style={[styles.label, { top: RISE + BELL / 2 + 6 }]} maxFontSizeMultiplier={1.1} numberOfLines={1}>
          Kim Geliyo?
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: Brand.black },
  tipWrap: { alignItems: 'center', marginBottom: 6 },
  tip: {
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tipText: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.text },
  tipArrow: {
    width: 10,
    height: 10,
    marginTop: -6,
    backgroundColor: Brand.surface,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: Brand.line,
    transform: [{ rotate: '45deg' }],
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: Brand.surface,
    borderTopWidth: 1,
    borderTopColor: Brand.line,
    paddingHorizontal: 4,
  },
  tab: {
    flex: 1,
    height: BAR - 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 14,
    gap: 4,
  },
  tabText: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk },
  abs: { position: 'absolute', alignSelf: 'center' },
  ring: {
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 2,
    borderColor: Brand.yellow,
  },
  bell: {
    width: BELL,
    height: BELL,
    borderRadius: BELL / 2,
    backgroundColor: Marka.sari,
    borderWidth: 5,
    borderColor: Marka.siyah,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    position: 'absolute',
    alignSelf: 'center',
    fontFamily: BrandFonts.headingBold,
    fontSize: Yazi.metin,
    color: Brand.yellow,
  },
});
