import { router } from 'expo-router';
import { createContext, useContext } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient } from 'react-native-svg';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { MenuIkon409, type Ikon409Ad } from '@/components/kimgeliyo/menu-ikon-409';
import { Icon } from '@/components/kimgeliyo/icon';
import { pastelDuraklar } from '@/components/sevdigim/arka-plan';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useKlavyeAcik } from '@/hooks/use-klavye';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { useFollow } from '@/lib/follow-context';
import { sesCal } from '@/lib/ses';

/**
 * Alt menü = Sevdiğim Tasarım (Fambo, 19 Ara 2026; tasarım 45-52): yüzen koyu hap çubuk, 5 öğe:
 * Ana Sayfa, Etkinlikler, ortada büyük pastel gradyan daire "+ Oluştur", Bildirimler (okunmamışsa pembe nokta), Profil.
 * Seçili öğe: ikonun arkasında koyu lavanta hap + lavanta yazı. Arkadaşlar çubukta yok (rota duruyor; Profil'den açılır,
 * açıkken Profil seçili görünür). Ortadaki düğme yeni etkinlik oluşturur ve zil sesini çalar; sekme geçişinde ses yok.
 */
export const MENU_YUKSEKLIK = 76;
/** Çubuğun ekran altından (güvenli alanın üstünden) boşluğu. */
export const MENU_ALT_BOSLUK = Bosluk.b12;

/** Yüzen menünün kapladığı alt alan (güvenli alan dahil); sayfalar içeriğin altına bu kadar boşluk bırakır. */
export const AltMenuBoslukContext = createContext(0);
export const useAltMenuBoslugu = () => useContext(AltMenuBoslukContext);

const ORTA = 64;
const IKON = 26;

/** Ortadaki pastel gradyan daire: yeni etkinlik oluşturur (resepsiyon zili sesi). */
function OrtaDugme() {
  const b = ORTA * ETKIN_OLCEK;
  return (
    <Pressable
      testID="alt-menu-etkinlik-olustur"
      onPress={() => {
        sesCal('etkinlik_olustur');
        router.push('/yeni-etkinlik');
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel="Yeni etkinlik oluştur"
      style={styles.sekme}>
      {({ pressed }) => (
        <>
          <View style={[styles.ortaHalka, pressed && { transform: [{ scale: 0.94 }] }]}>
            <Svg width={b} height={b}>
              <Defs>
                <LinearGradient id="altMenuOrta" x1="0" y1="0" x2="1" y2="1">
                  {pastelDuraklar()}
                </LinearGradient>
              </Defs>
              <Circle cx={b / 2} cy={b / 2} r={b / 2} fill="url(#altMenuOrta)" />
            </Svg>
            <View style={styles.ortaIkon} pointerEvents="none">
              <Icon name="plus" size={30 * ETKIN_OLCEK} color={Brand.koyuYazi} strokeWidth={2.4} />
            </View>
          </View>
          <View style={styles.ikonYeri} />
          <Text style={[styles.etiket, styles.etiketSecili]} numberOfLines={1}>
            Oluştur
          </Text>
        </>
      )}
    </Pressable>
  );
}

type Oge = { testID: string; label: string; ikon: Ikon409Ad; secili: boolean; nokta?: boolean; onPress: () => void };

function MenuOgesi({ testID, label, ikon, secili, nokta, onPress }: Oge) {
  const renk = secili ? Brand.lavanta : Brand.text;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="tab"
      accessibilityState={{ selected: secili }}
      accessibilityLabel={nokta ? `${label}, okunmamış var` : label}
      style={({ pressed }) => [styles.sekme, pressed && { opacity: 0.7 }]}>
      <View style={[styles.ikonYeri, secili && styles.ikonHap]}>
        <MenuIkon409 ad={ikon} renk={renk} boyut={IKON} oyuk={Brand.surface} />
        {nokta ? <View style={styles.nokta} testID={`${testID}-rozet`} /> : null}
      </View>
      <Text style={[styles.etiket, secili && styles.etiketSecili]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function YuzenMenu({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const klavyeAcik = useKlavyeAcik();
  const { unread } = useFollow();
  if (klavyeAcik) return null;

  const aktif = state.routes[state.index]?.name;
  const git = (ad: string) => {
    const route = state.routes.find((r) => r.name === ad);
    if (!route) return;
    const secili = route.name === aktif;
    const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!secili && !e.defaultPrevented) navigateToTab(route.key);
  };

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: insets.bottom + MENU_ALT_BOSLUK }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        <MenuOgesi testID="alt-menu-index" label="Ana Sayfa" ikon="ev" secili={aktif === 'index'} onPress={() => git('index')} />
        <MenuOgesi testID="alt-menu-etkinlikler" label="Etkinlikler" ikon="takvim" secili={aktif === 'etkinlikler'} onPress={() => git('etkinlikler')} />
        <OrtaDugme />
        <MenuOgesi testID="alt-menu-bildirimler" label="Bildirimler" ikon="zil" secili={false} nokta={unread > 0} onPress={() => router.push('/bildirimler')} />
        <MenuOgesi
          testID="alt-menu-profil"
          label="Profil"
          ikon="profil"
          secili={aktif === 'profil' || aktif === 'arkadaslar'}
          onPress={() => git('profil')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: Bosluk.b12 },
  bar: {
    height: MENU_YUKSEKLIK,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Kose.tam,
    backgroundColor: Brand.glass,
    borderWidth: 1,
    borderColor: Brand.line,
    paddingHorizontal: Bosluk.b4,
    elevation: 12,
  },
  sekme: { flex: 1, height: MENU_YUKSEKLIK, alignItems: 'center', justifyContent: 'center', gap: Bosluk.b4 },
  ikonYeri: { width: 52, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: Kose.tam },
  ikonHap: { backgroundColor: Brand.lavantaZemin },
  etiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, lineHeight: 16, color: Brand.text, maxWidth: '100%' },
  etiketSecili: { fontFamily: BrandFonts.bold, color: Brand.lavanta },
  nokta: { position: 'absolute', top: 2, right: 12, width: 9, height: 9, borderRadius: 5, backgroundColor: Brand.pembe },
  // Orta daire çubuğun üstüne taşar; çevresinde siyah halka ve pastel parıltı.
  ortaHalka: {
    position: 'absolute',
    top: -ORTA / 2 - 2,
    width: ORTA + 8,
    height: ORTA + 8,
    borderRadius: (ORTA + 8) / 2,
    backgroundColor: Brand.black,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0px 0px 22px 0px ${Brand.pariltiSeftali}`,
    elevation: 14,
  },
  ortaIkon: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
