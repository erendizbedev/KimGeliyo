import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router, usePathname, type Href } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SagOk, TonluIkonKutu, type SevdigimIkonAdi } from '@/components/drawer/sevdigim-ikon';
import { AuroraArkaPlan, GradyanKenarKart, HarfAvatar, Hap, LogoYazi, SayfaBasligi, YuvarlakIkonDugme } from '@/components/sevdigim';
import { confirmAction } from '@/components/takip/onay';
import { Brand, BrandFonts, TOUCH_MIN, type PastelTon } from '@/constants/brand';
import { Bosluk, Kose, SAYFA_KENAR } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { olcekli } from '@/lib/arayuz-olcegi';
import { useAuth } from '@/lib/auth';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';

const APP_VERSION = Constants.expoConfig?.version ?? '';

/** Panel açılırken soldan kayma payı (tam ekran menü, Tasarım 53). */
const KAYMA = 48;

type DrawerCtx = { open: () => void; close: () => void; isOpen: boolean };
const DrawerContext = createContext<DrawerCtx>({ open: () => {}, close: () => {}, isOpen: false });
export const useDrawer = () => useContext(DrawerContext);

export const PREMIUM_HREF: Href = '/premium';

/** "Çıkış yap" sorusu: menüde ve Ayarlar'da aynı. */
export const cikisSor = () => confirmAction('Çıkış yapılsın mı?', 'Hesabın ve etkinliklerin durur, istediğin zaman tekrar girersin.', 'Çıkış yap');

type MenuItem = { label: string; href: Href; icon: SevdigimIkonAdi; ton: PastelTon; sari?: boolean; hap?: string; testID?: string };

/** Sevdiğim Tasarım 53: her satır ayrı kart, solda tonlu ikon kutusu, sağda ok. Arkadaşlar alt menüde (Madde 4), burada tekrar yok. */
export const MENU_ITEMS: MenuItem[] = [
  { label: 'KimGeliyo? nedir', href: '/kimgeliyo', icon: 'bilgi', ton: 'lavanta' },
  { label: 'Sosyal puan', href: '/sosyal-puan', icon: 'yildiz', ton: 'seftali', sari: true },
  { label: 'Premium', href: PREMIUM_HREF, icon: 'tac', ton: 'seftali', hap: 'Keşfet', testID: 'menu-premium' },
  { label: 'Sık sorulanlar', href: '/sss', icon: 'soru', ton: 'mavi' },
  { label: 'Bize ulaşın', href: '/iletisim', icon: 'zarf', ton: 'nane' },
  { label: 'Ayarlar', href: '/ayarlar', icon: 'ayar', ton: 'lavanta' },
  { label: 'Yasal metinler', href: '/yasal', icon: 'belge', ton: 'seftali' },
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
  const { myStats, premium } = useKimGeliyo();
  const name = profile?.full_name || profile?.username || '';
  const puan = myStats?.stats.score;
  const alt = [puan != null ? `${puan.toLocaleString('tr-TR')} puan` : null, profile?.username ? `@${profile.username}` : null].filter(Boolean).join(' · ');
  const panelStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateX: interpolate(progress.get(), [0, 1], [-KAYMA, 0]) }],
  }));

  const go = (href: Href) => {
    onClose();
    router.navigate(href);
  };

  // Önce sorulur; "Vazgeç" denirse menü açık kalır.
  const cikis = async () => {
    if (!(await cikisSor())) return;
    onClose();
    void signOut();
  };

  return (
    <Animated.View accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.panel, { paddingTop: insets.top }, panelStyle]}>
      <AuroraArkaPlan />
      <View style={styles.bar}>
        <YuvarlakIkonDugme testID="menu-kapat" onPress={onClose} etiket="Menüyü kapat" ikon="x" />
        <Pressable onPress={() => go('/')} hitSlop={4} accessibilityRole="button" accessibilityLabel="Ana sayfa" style={styles.logo}>
          <LogoYazi boyut={Yazi.sayfa + 2} />
        </Pressable>
        <View style={styles.barBos} />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.nav, { paddingBottom: insets.bottom + Bosluk.b16 }]} showsVerticalScrollIndicator={false}>
        <SayfaBasligi baslik="Menü" />
        <GradyanKenarKart testID="menu-profil" onPress={() => go('/profil')} etiket="Profilini gör" dolgu={Bosluk.b14} style={styles.profilKart}>
          <View style={styles.profil}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.foto} />
            ) : (
              <HarfAvatar ad={name || '?'} boyut={56} halka ton="lavanta" />
            )}
            <View style={styles.profilOrta}>
              <Text style={styles.ad} numberOfLines={2}>
                {name}
              </Text>
              {alt ? (
                <Text style={styles.altYazi} numberOfLines={1}>
                  {alt}
                </Text>
              ) : null}
            </View>
            <Hap etiket="Profil" ton="lavanta" style={styles.hap} />
          </View>
        </GradyanKenarKart>

        <View style={styles.liste}>
          {MENU_ITEMS.map((item) => (
            <MenuRow key={item.label} item={item} premiumAcik={premium.isPremium} active={pathname === item.href} onPress={() => go(item.href)} />
          ))}
          <Pressable
            testID="menu-cikis"
            onPress={cikis}
            accessibilityRole="button"
            accessibilityLabel="Çıkış yap"
            style={({ pressed }) => [styles.row, styles.cikis, pressed && styles.rowPressed]}>
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <TonluIkonKutu ad="cikis" ton="pembe" />
            </View>
            <Text style={[styles.rowText, styles.cikisYazi]}>Çıkış yap</Text>
          </Pressable>
        </View>
        {APP_VERSION ? (
          <Text style={styles.surum} accessibilityLabel={`Sürüm ${APP_VERSION}`}>
            v{APP_VERSION}
          </Text>
        ) : null}
      </ScrollView>
    </Animated.View>
  );
}

function MenuRow({ item, premiumAcik, active, onPress }: { item: MenuItem; premiumAcik: boolean; active: boolean; onPress: () => void }) {
  // Premium üyesine "Keşfet" yerine durumu gösterilir.
  const uye = premiumAcik && item.href === PREMIUM_HREF;
  const hap = uye ? 'Açık' : item.hap;
  return (
    <Pressable
      testID={item.testID ?? `menu-${String(item.href).slice(1)}`}
      onPress={onPress}
      accessibilityRole="menuitem"
      accessibilityLabel={hap ? `${item.label}, ${hap}` : item.label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.row, active && styles.rowOn, pressed && styles.rowPressed]}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <TonluIkonKutu ad={item.icon} ton={item.ton} sari={item.sari} />
      </View>
      <View style={styles.rowOrta}>
        <Text style={styles.rowText} numberOfLines={2}>
          {item.label}
        </Text>
        {hap ? <Hap etiket={hap} ton={uye ? 'nane' : 'pembe'} tur={uye ? 'koyu' : 'dolu'} style={styles.hap} /> : null}
      </View>
      <SagOk />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: Brand.black },
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: SAYFA_KENAR, gap: Bosluk.b8 },
  logo: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: TOUCH_MIN },
  barBos: { width: TOUCH_MIN },
  nav: { paddingHorizontal: SAYFA_KENAR, paddingTop: Bosluk.b8 },
  profilKart: { marginBottom: Bosluk.b14 },
  profil: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  foto: { ...olcekli({ width: 56, height: 56 }), borderRadius: Kose.tam },
  profilOrta: { flex: 1, minWidth: 0, gap: Bosluk.b4 },
  ad: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum + 2, lineHeight: 25, color: Brand.text, letterSpacing: -0.3 },
  altYazi: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  liste: { gap: Bosluk.b8 },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b14,
    paddingHorizontal: Bosluk.b12,
    paddingVertical: Bosluk.b8,
    borderRadius: Kose.k24,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  rowOn: { borderColor: Brand.lavanta, backgroundColor: Brand.surfaceRaised },
  rowPressed: { backgroundColor: Brand.surfaceRaised },
  rowOrta: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10 },
  rowText: { flexShrink: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.kart + 1, color: Brand.text, letterSpacing: -0.2 },
  hap: { alignSelf: 'center' },
  cikis: { borderColor: Brand.pinkLine },
  cikisYazi: { flex: 1, color: Brand.pembe },
  surum: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textFaint, textAlign: 'center', marginTop: Bosluk.b12 },
});
