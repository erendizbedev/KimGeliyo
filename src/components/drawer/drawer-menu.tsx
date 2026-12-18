import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router, usePathname, type Href } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { Bosluk, Kose } from '@/constants/olcu';

const APP_VERSION = Constants.expoConfig?.version ?? '';

const DRAWER_WIDTH = 312;

type DrawerCtx = { open: () => void; close: () => void; isOpen: boolean };
const DrawerContext = createContext<DrawerCtx>({ open: () => {}, close: () => {}, isOpen: false });
export const useDrawer = () => useContext(DrawerContext);

export const PREMIUM_HREF: Href = '/premium';

type MenuItem = { label: string; href: Href; icon: number; group: 'menu' | 'yardim' };

/** Kapı stili (Tasarım 20): iki grup, ikonlu satırlar. Puan sayısı menüde görünmez (yalnız Profil'de). */
export const MENU_ITEMS: MenuItem[] = [
  { label: 'KimGeliyo?', href: '/kimgeliyo', icon: require('@/assets/images/menu-icons/door.png'), group: 'menu' },
  { label: 'Arkadaşlar', href: '/arkadaslar', icon: require('@/assets/images/menu-icons/users.png'), group: 'menu' },
  { label: 'Sosyal Puan', href: '/sosyal-puan', icon: require('@/assets/images/menu-icons/star.png'), group: 'menu' },
  { label: 'S.S.S.', href: '/sss', icon: require('@/assets/images/menu-icons/help.png'), group: 'yardim' },
  { label: 'Sorumluluk Reddi', href: '/yasal', icon: require('@/assets/images/menu-icons/scale.png'), group: 'yardim' },
  { label: 'Bize ulaşın', href: '/iletisim', icon: require('@/assets/images/menu-icons/chat.png'), group: 'yardim' },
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
  const name = profile?.full_name || profile?.username || '';
  const initial = (name || '?').charAt(0).toLocaleUpperCase('tr');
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
          <Pressable
            testID="menu-profil"
            onPress={() => go('/profil')}
            accessibilityRole="button"
            accessibilityLabel="Profilini gör"
            style={({ pressed }) => [styles.me, pressed && { opacity: 0.7 }]}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initial}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.meName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                {name}
              </Text>
              <Text style={styles.meSub} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {profile?.username ? `@${profile.username} · ` : ''}Profili gör
              </Text>
            </View>
          </Pressable>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.nav}>
          <Text style={styles.group}>MENÜ</Text>
          <View style={styles.card}>
            {MENU_ITEMS.filter((i) => i.group === 'menu').map((item, i) => (
              <MenuRow key={item.label} item={item} first={i === 0} active={pathname === item.href} onPress={() => go(item.href)} />
            ))}
            <Pressable
              testID="menu-premium"
              onPress={() => go(PREMIUM_HREF)}
              accessibilityRole="menuitem"
              accessibilityLabel="Kim Geliyo Premium, ayrıcalıkları keşfet"
              accessibilityState={{ selected: pathname === PREMIUM_HREF }}
              style={({ pressed }) => [styles.row, styles.rowLine, pressed && styles.rowPressed]}>
              <View style={styles.iconWrap}>
                <Image source={require('@/assets/images/menu-icons/crown.png')} style={styles.icon} tintColor={Brand.yellow} />
              </View>
              <Text style={styles.rowText} numberOfLines={1}>
                Premium
              </Text>
              <Text style={styles.premiumHint}>Keşfet</Text>
              <Text style={styles.chev}>›</Text>
            </Pressable>
          </View>
          <Text style={styles.group}>YARDIM</Text>
          <View style={styles.card}>
            {MENU_ITEMS.filter((i) => i.group === 'yardim').map((item, i) => (
              <MenuRow key={item.label} item={item} first={i === 0} active={pathname === item.href} onPress={() => go(item.href)} />
            ))}
          </View>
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
            ikon={<Image source={require('@/assets/images/menu-icons/logout.png')} style={styles.footIcon} tintColor={Brand.black} />}
          />
          <Text style={styles.footText}>v{APP_VERSION}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

function MenuRow({ item, first, active, onPress }: { item: MenuItem; first: boolean; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      testID={`menu-${String(item.href).slice(1)}`}
      onPress={onPress}
      accessibilityRole="menuitem"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.row, !first && styles.rowLine, active && styles.rowOn, pressed && !active && styles.rowPressed]}>
      <View style={styles.iconWrap}>
        <Image source={item.icon} style={styles.icon} tintColor={Brand.yellow} />
      </View>
      <Text style={styles.rowText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {item.label}
      </Text>
      <Text style={styles.chev}>›</Text>
    </Pressable>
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
  head: { paddingHorizontal: Bosluk.b22, paddingBottom: Bosluk.b22, borderBottomWidth: 1, borderBottomColor: Brand.line },
  logoHit: { alignSelf: 'flex-start', minHeight: TOUCH_MIN, justifyContent: 'center' },
  logo: { width: 154, height: 46 },
  me: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, marginTop: Bosluk.b18, minHeight: 56 },
  avatar: { width: 48, height: 48, borderRadius: Kose.k24, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.black },
  meName: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  meSub: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: Bosluk.b2 },
  nav: { paddingHorizontal: Bosluk.b14, paddingBottom: Bosluk.b16 },
  group: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 0.9, color: Brand.textFaint, marginTop: Bosluk.b18, marginBottom: Bosluk.b8, marginLeft: Bosluk.b4 },
  card: { borderRadius: Kose.k12, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.surface, overflow: 'hidden' },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, paddingHorizontal: Bosluk.b12 },
  rowLine: { borderTopWidth: 1, borderTopColor: Brand.line },
  rowOn: { backgroundColor: Brand.yellowSoft },
  rowPressed: { backgroundColor: Brand.surfaceRaised },
  iconWrap: { width: 32, height: 32, borderRadius: Kose.k8, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 18, height: 18 },
  rowText: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  premiumHint: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.yellow },
  chev: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.textFaint },
  foot: {
    marginTop: 'auto',
    borderTopWidth: 1,
    borderTopColor: Brand.line,
    paddingHorizontal: Bosluk.b22,
    paddingTop: Bosluk.b8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footIcon: { width: 20, height: 20 },
  footText: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
});
