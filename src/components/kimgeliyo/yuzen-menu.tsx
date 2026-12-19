import { router } from 'expo-router';
import { createContext, useContext } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { MenuIkon409, type Ikon409Ad } from '@/components/kimgeliyo/menu-ikon-409';
import { Brand } from '@/constants/brand';
import { Marka, MarkaFont } from '@/constants/marka';
import { useKlavyeAcik } from '@/hooks/use-klavye';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { sesCal } from '@/lib/ses';
import { Bosluk, Kose } from '@/constants/olcu';

/**
 * Alt menü = Tasarım 406 "Cam" (Fambo seçti, 19 Ara 2026): ekranın altından ayrık, köşeleri yuvarlak
 * yarı saydam cam çubuk; her sekmede ikon + ad; seçili sekme sarı ikon + sarı ad + kısa sarı çizgi +
 * arkasında yumuşak sarı ışık. Ortada parlak sarı zil küresi, altında "Oluştur". Eski kapı kemeri kalktı
 * (taşma yapıyordu). Önceki sürüm: main 7ccde3c.
 * KURAL (Doktor, 14 Ara 2026): ortadaki sarı "etkinlik oluştur" zili asla kaldırılmaz; menü değişse de ortada durur.
 * KURAL: 4 sekme geçişinde ses yok; ses yalnız zilde.
 */
export const MENU_YUKSEKLIK = 68;
/** Cam çubuğun ekran altından (güvenli alanın üstünden) boşluğu. */
export const MENU_ALT_BOSLUK = Bosluk.b12;

/** Yüzen menünün kapladığı alt alan (güvenli alan dahil); sayfalar içeriğin altına bu kadar boşluk bırakır. */
export const AltMenuBoslukContext = createContext(0);
export const useAltMenuBoslugu = () => useContext(AltMenuBoslukContext);

const ZIL = 60;
const ETIKET = 12;

/** Ortadaki sarı zil küresi: yeni etkinlik oluşturur (resepsiyon zili sesi). Asla kaldırılmaz. Basınca içe basılıp parlar. */
function OrtaZil() {
  return (
    <Pressable
      testID="alt-menu-etkinlik-olustur"
      onPress={() => {
        sesCal('etkinlik_olustur');
        router.push('/yeni-etkinlik');
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel="Kim Geliyo? Yeni etkinlik oluştur"
      style={styles.zilSekme}>
      {({ pressed }) => (
        <>
          <View style={[styles.zilHalka, pressed && styles.zilHalkaBasili]}>
            <View style={[styles.zil, pressed && { transform: [{ scale: 0.92 }] }]}>
              <Svg width={ZIL * ETKIN_OLCEK} height={ZIL * ETKIN_OLCEK} viewBox={`0 0 ${ZIL} ${ZIL}`}>
                <Defs>
                  <RadialGradient id="zilKure" cx="45%" cy="32%" r="70%">
                    <Stop offset="0" stopColor={Brand.yellowLight} />
                    <Stop offset="0.45" stopColor={Brand.yellow} />
                    <Stop offset="1" stopColor={Brand.yellowDark} />
                  </RadialGradient>
                </Defs>
                <Circle cx={ZIL / 2} cy={ZIL / 2} r={ZIL / 2} fill="url(#zilKure)" />
              </Svg>
              <View style={styles.zilIkon} pointerEvents="none">
                <MenuIkon409 ad="zil" renk={Brand.zilIkon} boyut={pressed ? 30 : 28} dolu={pressed} oyuk={Brand.yellow} />
              </View>
            </View>
          </View>
          <View style={styles.ikonKutu} />
          <Text style={styles.etiket} numberOfLines={1}>
            Oluştur
          </Text>
          <View style={styles.cizgi} />
        </>
      )}
    </Pressable>
  );
}

/** Seçili sekmenin arkasındaki yumuşak sarı ışık. */
function SeciliIsik() {
  return (
    <Svg width={72 * ETKIN_OLCEK} height={MENU_YUKSEKLIK * ETKIN_OLCEK} viewBox={`0 0 72 ${MENU_YUKSEKLIK}`} style={styles.isik} pointerEvents="none">
      <Defs>
        <RadialGradient id="seciliIsik" cx="50%" cy="40%" r="50%">
          <Stop offset="0" stopColor={Brand.yellow} stopOpacity={0.22} />
          <Stop offset="1" stopColor={Brand.yellow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={36} cy={MENU_YUKSEKLIK * 0.4} r={34} fill="url(#seciliIsik)" />
    </Svg>
  );
}

/** Sekmeler ve 409 ikonları (Fambo seçti, 19 Ara 2026). */
const SEKMELER: Record<string, { label: string; ikon: Ikon409Ad }> = {
  index: { label: 'Ana sayfa', ikon: 'ev' },
  etkinlikler: { label: 'Etkinlikler', ikon: 'takvim' },
  arkadaslar: { label: 'Arkadaşlar', ikon: 'arkadaslar' },
  profil: { label: 'Profil', ikon: 'profil' },
};

export function YuzenMenu({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const klavyeAcik = useKlavyeAcik();
  if (klavyeAcik) return null;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: insets.bottom + MENU_ALT_BOSLUK }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        {state.routes.flatMap((route, i) => {
          const t = SEKMELER[route.name];
          if (!t) return [];
          const secili = i === state.index;
          const renk = secili ? Brand.yellow : Brand.textMuted;
          const bas = () => {
            const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!secili && !e.defaultPrevented) {
              navigateToTab(route.key);
            }
          };
          const sekme = (
            <Pressable
              key={route.key}
              testID={`alt-menu-${route.name}`}
              onPress={bas}
              hitSlop={4}
              accessibilityRole="tab"
              accessibilityState={{ selected: secili }}
              accessibilityLabel={t.label}
              style={({ pressed }) => [styles.sekme, pressed && { opacity: 0.7 }]}>
              {secili ? <SeciliIsik /> : null}
              <View style={styles.ikonKutu}>
                <MenuIkon409 ad={t.ikon} renk={renk} boyut={secili ? 28 : 26} dolu={secili} oyuk={Brand.wing} />
              </View>
              <Text style={[styles.etiket, secili && styles.etiketSecili]} numberOfLines={1}>
                {t.label}
              </Text>
              <View style={[styles.cizgi, secili && styles.cizgiSecili]} />
            </Pressable>
          );
          // Zil, Etkinlikler ile Arkadaşlar arasında (ortada) durur.
          return route.name === 'arkadaslar' ? [<OrtaZil key="orta-zil" />, sekme] : [sekme];
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: Bosluk.b12 },
  // Cam çubuk: yarı saydam koyu zemin, ince açık kenar, yuvarlak köşe.
  bar: {
    height: MENU_YUKSEKLIK,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Kose.k24,
    backgroundColor: Brand.glass,
    borderWidth: 1,
    borderColor: Brand.glassEdge,
    paddingHorizontal: Bosluk.b4,
    elevation: 12,
  },
  sekme: { flex: 1, height: MENU_YUKSEKLIK, alignItems: 'center', justifyContent: 'center', gap: Bosluk.b2, paddingTop: Bosluk.b4 },
  isik: { position: 'absolute', top: 0, alignSelf: 'center' },
  etiket: { fontFamily: MarkaFont.orta, fontSize: ETIKET, lineHeight: 16, color: Brand.textMuted, maxWidth: '100%' },
  etiketSecili: { fontFamily: MarkaFont.kalin, color: Brand.yellow },
  cizgi: { width: 16, height: 2, borderRadius: 1, backgroundColor: 'transparent' },
  cizgiSecili: { backgroundColor: Brand.yellow },
  zilSekme: { flex: 1, height: MENU_YUKSEKLIK, alignItems: 'center', justifyContent: 'center', gap: Bosluk.b2, paddingTop: Bosluk.b4 },
  ikonKutu: { height: 28, alignItems: 'center', justifyContent: 'center' },
  // Zil küresi çubuğun üstüne taşar; çevresinde koyu halka.
  zilHalka: {
    position: 'absolute',
    top: -ZIL / 2 - 4,
    width: ZIL + 8,
    height: ZIL + 8,
    borderRadius: (ZIL + 8) / 2,
    backgroundColor: Marka.siyah,
    borderWidth: 1,
    borderColor: Brand.glassEdge,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 14,
  },
  zilHalkaBasili: { borderColor: Brand.yellowA45 },
  zil: { position: 'absolute', top: 3, left: 3, width: ZIL, height: ZIL },
  zilIkon: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
