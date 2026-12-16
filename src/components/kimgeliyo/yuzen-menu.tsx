import { router } from 'expo-router';
import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { Icon } from '@/components/kimgeliyo/icon';
import { Brand, BrandFonts } from '@/constants/brand';
import { Marka } from '@/constants/marka';
import { Yazi } from '@/constants/yazi';
import { useKlavyeAcik } from '@/hooks/use-klavye';
import { sesCal } from '@/lib/ses';
import { Bosluk, Kose } from '@/constants/olcu';

/**
 * Yüzen alt menü (tasarım 3, /mnt/project-files/tasarim/alt-menu/3-yuzen-menu.png):
 * kenarlardan ayrık, yuvarlak çubuk; seçili sayfa sarı daire + yanında adı. İçerik altından kayar.
 * KURAL (Doktor, 14 Ara 2026): ortadaki sarı "etkinlik oluştur" zili asla kaldırılmaz; menü değişse de ortada durur.
 */
export const MENU_YUKSEKLIK = 64;
export const MENU_ALT_BOSLUK = 10;

/** Yüzen menünün kapladığı alt alan (güvenli alan dahil); sayfalar içeriğin altına bu kadar boşluk bırakır. */
export const AltMenuBoslukContext = createContext(0);
export const useAltMenuBoslugu = () => useContext(AltMenuBoslukContext);

const ProfilIkonu = (color: string, size: number) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
    <Circle cx={12} cy={8} r={4} />
    <Path d="M4 21c0-4 4-7 8-7s8 3 8 7" />
  </Svg>
);

const ZIL = 58;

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

const SEKMELER: Record<string, { label: string; icon: (color: string, size: number) => ReactNode }> = {
  index: { label: 'Ana sayfa', icon: (c, s) => <Icon name="house" size={s} color={c} /> },
  etkinlikler: { label: 'Etkinlikler', icon: (c, s) => <Icon name="calendar-days" size={s} color={c} /> },
  arkadaslar: { label: 'Arkadaşlar', icon: (c, s) => <Icon name="users" size={s} color={c} /> },
  profil: { label: 'Profil', icon: ProfilIkonu },
};

export function YuzenMenu({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const klavyeAcik = useKlavyeAcik();
  if (klavyeAcik) return null;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + MENU_ALT_BOSLUK }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        {state.routes.flatMap((route, i) => {
          const t = SEKMELER[route.name];
          if (!t) return [];
          const secili = i === state.index;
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
              style={({ pressed }) => [secili ? styles.secili : styles.sekme, pressed && { opacity: 0.7 }]}>
              {secili ? (
                <>
                  <View style={styles.daire}>{t.icon(Brand.onAccent, 22)}</View>
                  <Text style={styles.etiket} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                    {t.label}
                  </Text>
                </>
              ) : (
                t.icon(Brand.textMuted, 24)
              )}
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
  wrap: { position: 'absolute', left: 16, right: 16 },
  bar: {
    height: MENU_YUKSEKLIK,
    borderRadius: MENU_YUKSEKLIK / 2,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: Bosluk.b8,
    shadowColor: Brand.shadow,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
  sekme: { width: 48, height: 48, borderRadius: Kose.k24, alignItems: 'center', justifyContent: 'center' },
  secili: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b8,
    height: 48,
    borderRadius: Kose.k24,
    paddingLeft: Bosluk.b4,
    paddingRight: Bosluk.b16,
    backgroundColor: Brand.yellowSoft,
    flexShrink: 1,
  },
  daire: {
    width: 40,
    height: 40,
    borderRadius: Kose.k20,
    backgroundColor: Brand.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zil: {
    width: ZIL,
    height: ZIL,
    borderRadius: ZIL / 2,
    marginTop: -ZIL / 2,
    backgroundColor: Marka.sari,
    borderWidth: 4,
    borderColor: Marka.siyah,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 14,
  },
  etiket: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.yellow, flexShrink: 1 },
});
