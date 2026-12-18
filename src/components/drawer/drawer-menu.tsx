import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router, usePathname, type Href } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BolumSatiri, OdakKart, OdakKutulari, SatirKarti } from '@/components/ana-sayfa/ortak';
import { MenuIkon, type MenuIkonAdi } from '@/components/kimgeliyo/menu-ikon';
import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { Bosluk, Kose } from '@/constants/olcu';

const APP_VERSION = Constants.expoConfig?.version ?? '';

const DRAWER_WIDTH = 312;

type DrawerCtx = { open: () => void; close: () => void; isOpen: boolean };
const DrawerContext = createContext<DrawerCtx>({ open: () => {}, close: () => {}, isOpen: false });
export const useDrawer = () => useContext(DrawerContext);

export const PREMIUM_HREF: Href = '/premium';

type MenuItem = { label: string; href: Href; icon: MenuIkonAdi; group: 'menu' | 'yardim' };

/** Kapı stili (Tasarım 20): iki grup, ikonlu satırlar. Puan sayısı menüde görünmez (yalnız Profil'de). */
export const MENU_ITEMS: MenuItem[] = [
  { label: 'KimGeliyo?', href: '/kimgeliyo', icon: 'kapi', group: 'menu' },
  { label: 'Arkadaşlar', href: '/arkadaslar', icon: 'arkadaslar', group: 'menu' },
  { label: 'Sosyal Puan', href: '/sosyal-puan', icon: 'yildiz', group: 'menu' },
  { label: 'S.S.S.', href: '/sss', icon: 'soru', group: 'yardim' },
  { label: 'Sorumluluk Reddi', href: '/yasal', icon: 'terazi', group: 'yardim' },
  { label: 'Bize ulaşın', href: '/iletisim', icon: 'sohbet', group: 'yardim' },
];

/** Uygulamayı saran çekmece: sol üstteki menü düğmesiyle açılır. */
export function DrawerProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const progress = useSharedValue(0);

  const open = useCallback(() => {
    setMounted(true);
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const ayar = { duration: isOpen ? 240 : 200, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never };
    progress.set(
      withTiming(isOpen ? 1 : 0, ayar, (finished) => {
        if (finished && !isOpen) scheduleOnRN(setMounted, false);
      }),
    );
  }, [isOpen, progress]);

  useEffect(() => {
    if (!isOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [isOpen]);

  const value = useMemo(() => ({ open, close, isOpen }), [open, close, isOpen]);

  return (
    <DrawerContext.Provider value={value}>
      <View style={{ flex: 1, backgroundColor: Brand.black }}>
        {children}
        {mounted && <DrawerPanel progress={progress} onClose={close} />}
      </View>
    </DrawerContext.Provider>
  );
}

function DrawerPanel({ progress, onClose }: { progress: SharedValue<number>; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { profile, signOut } = useAuth();
  const { premium, quota } = useKimGeliyo();
  const name = profile?.full_name || profile?.username || '';
  const initial = (name || '?').charAt(0).toLocaleUpperCase('tr');
  // Tasarım 309: Premium durumu sarı kartın kutularında (puan menüde görünmez).
  const planKutulari: [string | number, string][] = premium.isPremium
    ? [
        ['Premium', 'plan'],
        ['∞', 'buluşma hakkı'],
      ]
    : [
        ['Ücretsiz', 'plan'],
        [quota.remaining ?? '∞', 'bu ay kalan hak'],
      ];
  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(progress.get(), [0, 1], [-DRAWER_WIDTH, 0]) }] }));

  const go = (href: Href) => {
    onClose();
    router.navigate(href);
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: Brand.scrim }, scrimStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Menüyü kapat" />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[styles.panel, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 12 }, panelStyle]}>
        <View style={styles.head}>
          <Pressable onPress={() => go('/')} accessibilityRole="button" accessibilityLabel="Ana sayfa" style={styles.logoHit}>
            <Image source={require('@/assets/logo/logo-horizontal-transparent.png')} style={styles.logo} contentFit="contain" />
          </Pressable>
          <OdakKart
            testID="menu-profil"
            onPress={() => go('/profil')}
            accessibilityLabel="Profilini gör"
            etiket={profile?.username ? `@${profile.username}` : 'PROFİLİN'}
            baslik={name}
            style={styles.odak}>
            <View style={styles.odakAlt}>
              {profile?.avatar_url ? (
                <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
              ) : (
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initial}</Text>
                </View>
              )}
              <Text style={styles.odakLink} numberOfLines={1}>
                Profili gör ›
              </Text>
            </View>
            <OdakKutulari kutular={planKutulari} />
          </OdakKart>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.nav}>
          <BolumSatiri baslik="Menü" tumu={false} style={styles.group} />
          {MENU_ITEMS.filter((i) => i.group === 'menu').map((item) => (
            <MenuRow key={item.label} item={item} active={pathname === item.href} onPress={() => go(item.href)} />
          ))}
          <SatirKarti
            testID="menu-premium"
            onPress={() => go(PREMIUM_HREF)}
            accessibilityRole="menuitem"
            accessibilityLabel="Kim Geliyo Premium, ayrıcalıkları keşfet"
            secili={pathname === PREMIUM_HREF}
            sol={
              <View style={styles.iconWrap}>
                <MenuIkon ad="tac" renk={Brand.yellow} boyut={20} />
              </View>
            }
            baslik="Premium"
            sag={
              <Text style={styles.premiumHint} numberOfLines={1}>
                {premium.isPremium ? 'Açık ›' : 'Keşfet ›'}
              </Text>
            }
          />
          <BolumSatiri baslik="Yardım" tumu={false} style={styles.group} />
          {MENU_ITEMS.filter((i) => i.group === 'yardim').map((item) => (
            <MenuRow key={item.label} item={item} active={pathname === item.href} onPress={() => go(item.href)} />
          ))}
        </ScrollView>

        <View style={styles.foot}>
          <Dugme
            testID="menu-cikis"
            etiket="Çıkış yap"
            tur="tehlike"
            yukseklik={44}
            onPress={() => {
              onClose();
              signOut();
            }}
            ikon={<MenuIkon ad="cikis" renk={Brand.black} boyut={20} />}
          />
          <Text style={styles.footText}>v{APP_VERSION}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

function MenuRow({ item, active, onPress }: { item: MenuItem; active: boolean; onPress: () => void }) {
  return (
    <SatirKarti
      testID={`menu-${String(item.href).slice(1)}`}
      onPress={onPress}
      accessibilityRole="menuitem"
      secili={active}
      sol={
        <View style={styles.iconWrap}>
          <MenuIkon ad={item.icon} renk={Brand.yellow} boyut={20} />
        </View>
      }
      baslik={item.label}
    />
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    backgroundColor: Brand.drawer,
    borderRightWidth: 1,
    borderRightColor: Brand.line,
  },
  head: { paddingHorizontal: Bosluk.b16, paddingBottom: Bosluk.b16, borderBottomWidth: 1, borderBottomColor: Brand.line },
  logoHit: { alignSelf: 'flex-start', minHeight: TOUCH_MIN, justifyContent: 'center' },
  logo: { width: 154, height: 46 },
  // Tasarım 309 (Fambo, 18 Ara 2026): sarı odak kartı + 300 satır kartları; 8 px düzen.
  odak: { padding: Bosluk.b16 },
  odakAlt: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, marginTop: Bosluk.b8, marginBottom: Bosluk.b8 },
  avatar: { width: 40, height: 40, borderRadius: Kose.k20, backgroundColor: Brand.black, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: BrandFonts.display, fontSize: Yazi.vurgu, color: Brand.yellow },
  odakLink: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.black },
  nav: { paddingHorizontal: Bosluk.b16, paddingBottom: Bosluk.b16 },
  group: { marginTop: Bosluk.b24, marginBottom: 0 },
  // Tasarım 28: ikon kutusunun üstü kapı gibi kemerli.
  iconWrap: { width: 40, height: 44, borderTopLeftRadius: Kose.k16, borderTopRightRadius: Kose.k16, borderBottomLeftRadius: Kose.k4, borderBottomRightRadius: Kose.k4, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  premiumHint: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.yellow },
  foot: {
    marginTop: 'auto',
    borderTopWidth: 1,
    borderTopColor: Brand.line,
    paddingHorizontal: Bosluk.b16,
    paddingTop: Bosluk.b8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footText: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textMuted },
});
