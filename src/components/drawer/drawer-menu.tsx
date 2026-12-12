import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router, usePathname, type Href } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, BackHandler, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';

const APP_VERSION = Constants.expoConfig?.version ?? '';

const DRAWER_WIDTH = 312;

type DrawerCtx = { open: () => void; close: () => void; isOpen: boolean };
const DrawerContext = createContext<DrawerCtx>({ open: () => {}, close: () => {}, isOpen: false });
export const useDrawer = () => useContext(DrawerContext);

export const MENU_ITEMS: { label: string; href: Href; icon: number; badge?: string }[] = [
  { label: 'KimGeliyo?', href: '/kimgeliyo', icon: require('@/assets/images/menu-icons/door.png') },
  { label: 'Arkadaşlar', href: '/arkadaslar', icon: require('@/assets/images/menu-icons/users.png') },
  { label: 'Sosyal Puan', href: '/sosyal-puan', icon: require('@/assets/images/menu-icons/star.png'), badge: '780' },
  { label: 'Kim Geliyo Premium', href: '/premium', icon: require('@/assets/images/menu-icons/crown.png') },
  { label: 'S.s.s', href: '/sss', icon: require('@/assets/images/menu-icons/help.png') },
  { label: 'Sorumluluk Reddi', href: '/yasal', icon: require('@/assets/images/menu-icons/scale.png') },
  { label: 'Bize ulaşın', href: '/iletisim', icon: require('@/assets/images/menu-icons/chat.png') },
];

/** Uygulamayı saran çekmece: sol üstteki menü düğmesiyle açılır. */
export function DrawerProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));

  const open = useCallback(() => {
    setMounted(true);
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    Animated.timing(progress, {
      toValue: isOpen ? 1 : 0,
      duration: isOpen ? 240 : 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !isOpen) setMounted(false);
    });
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

function DrawerPanel({ progress, onClose }: { progress: Animated.Value; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { profile, signOut } = useAuth();
  const name = profile?.full_name || profile?.username || '';
  const initial = (name || '?').charAt(0).toLocaleUpperCase('tr');
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [-DRAWER_WIDTH, 0] });

  const go = (href: Href) => {
    onClose();
    router.navigate(href);
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: Brand.scrim, opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Menüyü kapat" />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[styles.panel, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 12, transform: [{ translateX }] }]}>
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
              <Text style={styles.meName} numberOfLines={1}>
                {name}
              </Text>
              <Text style={styles.meSub} numberOfLines={1}>
                {profile?.username ? `@${profile.username} · ` : ''}Profilini gör
              </Text>
            </View>
          </Pressable>
        </View>

        <View style={styles.nav}>
          {MENU_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Pressable
                key={item.label}
                testID={`menu-${String(item.href).slice(1)}`}
                onPress={() => go(item.href)}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [styles.item, active && styles.itemOn, pressed && !active && styles.itemPressed]}>
                <Image source={item.icon} style={styles.icon} tintColor={active ? Brand.black : Brand.yellow} />
                <Text style={[styles.itemText, active && { color: Brand.black }]}>{item.label}</Text>
                {item.badge && !active && <Text style={styles.badge}>{item.badge}</Text>}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.foot}>
          <Pressable
            style={styles.footBtn}
            testID="menu-cikis"
            accessibilityRole="button"
            onPress={() => {
              onClose();
              signOut();
            }}>
            <Image source={require('@/assets/images/menu-icons/logout.png')} style={styles.footIcon} tintColor={Brand.textMuted} />
            <Text style={styles.footText}>Çıkış yap</Text>
          </Pressable>
          <Text style={styles.footText}>v{APP_VERSION}</Text>
        </View>
      </Animated.View>
    </View>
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
  head: { paddingHorizontal: 22, paddingBottom: 22, borderBottomWidth: 1, borderBottomColor: Brand.line },
  logoHit: { alignSelf: 'flex-start', minHeight: TOUCH_MIN, justifyContent: 'center' },
  logo: { width: 154, height: 46 },
  me: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, minHeight: 56 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.black },
  meName: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  meSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: 2 },
  nav: { padding: 12, gap: 6 },
  item: { height: 60, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16 },
  itemOn: { backgroundColor: Brand.yellow },
  itemPressed: { backgroundColor: Brand.surfaceRaised },
  icon: { width: 24, height: 24 },
  itemText: { fontFamily: BrandFonts.heading, fontSize: Yazi.sayfa, color: Brand.text },
  badge: {
    marginLeft: 'auto',
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: Yazi.metin,
    color: Brand.yellow,
    backgroundColor: Brand.yellowSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  foot: {
    marginTop: 'auto',
    borderTopWidth: 1,
    borderTopColor: Brand.line,
    paddingHorizontal: 22,
    paddingTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: TOUCH_MIN },
  footIcon: { width: 20, height: 20 },
  footText: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
});
