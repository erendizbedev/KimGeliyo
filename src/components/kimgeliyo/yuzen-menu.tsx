import { router } from 'expo-router';
import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { MenuIkon } from '@/components/kimgeliyo/menu-ikon';
import { Brand } from '@/constants/brand';
import { Marka } from '@/constants/marka';
import { useKlavyeAcik } from '@/hooks/use-klavye';
import { sesCal } from '@/lib/ses';
import { Bosluk, Kose } from '@/constants/olcu';

/**
 * Alt menü, Kapı Girişi stili (Fambo, 18 Ara 2026): ekranın altına sabit, ince gri üst çizgi,
 * yalnız ikon (yazı çıkmaz, Fambo 18 Ara); seçili sekme sarı ikon + kapı biçimli sarı çerçeve (Tasarım 28). Eski yüzen menü: dal claude/yedek-onceki-tasarim.
 * KURAL (Doktor, 14 Ara 2026): ortadaki sarı "etkinlik oluştur" zili asla kaldırılmaz; menü değişse de ortada durur.
 */
export const MENU_YUKSEKLIK = 64;
export const MENU_ALT_BOSLUK = 0;

/** Yüzen menünün kapladığı alt alan (güvenli alan dahil); sayfalar içeriğin altına bu kadar boşluk bırakır. */
export const AltMenuBoslukContext = createContext(0);
export const useAltMenuBoslugu = () => useContext(AltMenuBoslukContext);

const ZIL = 56;

/**
 * Seçili sekme görünümü. 'kapi' bugünkü (Tasarım 28). Fambo'ya sunulan seçenekler (19 Ara 2026):
 * 'cizgi' (318) ince sarı üst gösterge, 'pill' (319) ikon arkasında yumuşak sarı hap, 'nokta' (320) dolgulu ikon + altında nokta.
 * Hiçbiri çubuk yüksekliğini aşmaz; alt güvenli alana taşmaz.
 */
export type SeciliStil = 'kapi' | 'cizgi' | 'pill' | 'nokta';
export const SECILI_STIL = 'kapi' as SeciliStil;

/** Ortadaki sarı zil: yeni etkinlik oluşturur (resepsiyon zili sesi). Asla kaldırılmaz. */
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
      style={({ pressed }) => [styles.zil, pressed && { transform: [{ scale: 0.94 }] }]}>
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={Marka.siyah} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M6 9a6 6 0 0 1 12 0c0 6 2 8 2 8H4s2-2 2-8" />
        <Path d="M10 21a2 2 0 0 0 4 0" />
      </Svg>
    </Pressable>
  );
}

const SEKMELER: Record<string, { label: string; icon: (color: string, size: number, dolgu?: string) => ReactNode }> = {
  index: { label: 'Ana sayfa', icon: (c, s, d) => <MenuIkon ad="ev" renk={c} boyut={s} dolgu={d} /> },
  etkinlikler: { label: 'Etkinlikler', icon: (c, s, d) => <MenuIkon ad="takvim" renk={c} boyut={s} dolgu={d} /> },
  arkadaslar: { label: 'Arkadaşlar', icon: (c, s, d) => <MenuIkon ad="arkadaslar" renk={c} boyut={s} dolgu={d} /> },
  profil: { label: 'Profil', icon: (c, s, d) => <MenuIkon ad="profil" renk={c} boyut={s} dolgu={d} /> },
};

export function YuzenMenu({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const klavyeAcik = useKlavyeAcik();
  if (klavyeAcik) return null;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: insets.bottom }]}>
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
              <SeciliGorunum secili={secili}>{t.icon(renk, 26, secili && SECILI_STIL === 'nokta' ? Brand.yellowA45 : undefined)}</SeciliGorunum>
            </Pressable>
          );
          // Zil, Etkinlikler ile Arkadaşlar arasında (ortada) durur.
          return route.name === 'arkadaslar' ? [<OrtaZil key="orta-zil" />, sekme] : [sekme];
        })}
      </View>
    </View>
  );
}

/** Sekme ikonunun çevresi, SECILI_STIL'e göre. */
function SeciliGorunum({ secili, children }: { secili: boolean; children: ReactNode }) {
  switch (SECILI_STIL) {
    case 'cizgi':
      return (
        <>
          <View style={[styles.cizgi, secili && styles.cizgiSecili]} />
          {children}
        </>
      );
    case 'pill':
      return <View style={[styles.pill, secili && styles.pillSecili]}>{children}</View>;
    case 'nokta':
      return (
        <View style={styles.noktaKutu}>
          {children}
          <View style={[styles.nokta, secili && styles.noktaSecili]} />
        </View>
      );
    default:
      return <View style={[styles.kapi, secili && styles.kapiSecili]}>{children}</View>;
  }
}

const styles = StyleSheet.create({
  // Kapı Girişi stili (Fambo, 18 Ara 2026): ekranın altına sabit çubuk, ince gri üst çizgi, her sekmede ikon + ad.
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: Brand.black, borderTopWidth: 1.5, borderTopColor: Brand.line },
  bar: {
    height: MENU_YUKSEKLIK,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: Bosluk.b4,
  },
  sekme: { flex: 1, height: MENU_YUKSEKLIK, alignItems: 'center', justifyContent: 'center', gap: Bosluk.b4 },
  // Tasarım 28: seçili sekmenin çevresinde üstü kemerli, altı açık sarı kapı çerçevesi.
  kapi: {
    width: 52,
    height: 50,
    marginTop: Bosluk.b14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: 'transparent',
    borderTopLeftRadius: Kose.k24,
    borderTopRightRadius: Kose.k24,
  },
  kapiSecili: { borderColor: Brand.yellow },
  // 318: sekmenin tepesinde, çubuğun üst çizgisine oturan kısa sarı gösterge.
  cizgi: { position: 'absolute', top: -1.5, width: 28, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  cizgiSecili: { backgroundColor: Brand.yellow },
  // 319: Material 3 tarzı hap; ikonun arkasında düşük opak sarı dolgu.
  pill: { width: 60, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  pillSecili: { backgroundColor: Brand.yellowA20 },
  // 320: dolgulu ikon + altında küçük sarı nokta.
  noktaKutu: { alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 9 },
  nokta: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'transparent' },
  noktaSecili: { backgroundColor: Brand.yellow },
  zil: {
    width: ZIL,
    height: ZIL,
    borderRadius: ZIL / 2,
    marginTop: -ZIL / 2,
    marginHorizontal: Bosluk.b4,
    backgroundColor: Marka.sari,
    borderWidth: 4,
    borderColor: Marka.siyah,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 14,
  },
});
