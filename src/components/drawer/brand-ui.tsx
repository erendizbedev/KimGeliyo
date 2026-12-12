import { Image } from 'expo-image';
import { router, useFocusEffect, useRoute } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDrawer } from '@/components/drawer/drawer-menu';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useKlavyeAcik, useKlavyeKaydirma } from '@/hooks/use-klavye';
import { goBackOrHome, handleHardwareBack, isHomeRoute } from '@/lib/navigation';

/**
 * Sabit üst çubuk. Her sayfada aynı yerde durur (kaydırılan içeriğin dışında).
 * - Ana ekran: solda menü, başlık, sağda `right` (ör. bildirim).
 * - İç sayfalar: solda geri tuşu, başlık, sağda `right` + menü.
 * Geri tuşu: geçmiş varsa bir önceki sayfa, yoksa ana ekran. Android geri tuşu da aynı kurala uyar.
 * `back` verilmezse ana ekran olup olmadığına bakılarak kendiliğinden seçilir.
 */
export function AppHeader({
  title,
  accent,
  right,
  back,
}: {
  title: string;
  accent?: string;
  right?: ReactNode;
  back?: boolean;
}) {
  const { open } = useDrawer();
  // Ekranın kendi rotası: arkada bekleyen ana ekran da doğru çizilir.
  const route = useRoute();
  const showBack = back ?? !isHomeRoute(route.name);

  // Sistem geri tuşu: iç sayfa linkle doğrudan açıldıysa uygulamadan çıkmak yerine ana ekrana dön.
  useFocusEffect(
    useCallback(() => {
      if (!showBack) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => handleHardwareBack(false, router));
      return () => sub.remove();
    }, [showBack]),
  );

  const menuBtn = (
    <Pressable
      testID="menu-ac"
      onPress={open}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel="Menüyü aç"
      style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <Image source={require('@/assets/images/menu-icons/menu.png')} style={{ width: 26, height: 26 }} tintColor={Brand.text} />
    </Pressable>
  );

  return (
    <View style={styles.bar}>
      {showBack ? (
        <Pressable
          testID="geri"
          onPress={() => goBackOrHome(router)}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel="Geri"
          style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: Brand.surfaceRaised }]}>
          <Image
            source={require('@/assets/images/menu-icons/down.png')}
            style={{ width: 28, height: 28, transform: [{ rotate: '90deg' }] }}
            tintColor={Brand.yellow}
          />
        </Pressable>
      ) : (
        menuBtn
      )}
      <Text style={[styles.title, styles.titleFlex]} numberOfLines={1}>
        {title}
        {accent ? <Text style={{ color: Brand.yellow }}>{accent}</Text> : null}
      </Text>
      {right}
      {showBack ? menuBtn : null}
    </View>
  );
}

/** Üst çubuk ikonu. `badge` > 0 ise sağ üstte sarı sayı rozeti çıkar (ör. okunmamış bildirim). */
export function IconButton({
  icon,
  label,
  onPress,
  badge,
  testID,
}: {
  icon: number;
  label: string;
  onPress?: () => void;
  badge?: number;
  testID?: string;
}) {
  const count = badge && badge > 0 ? badge : 0;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count} okunmamış` : label}
      style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <Image source={icon} style={{ width: 24, height: 24 }} tintColor={Brand.text} />
      {count ? (
        <View style={styles.badge} testID={testID ? `${testID}-rozet` : undefined}>
          <Text style={styles.badgeText} maxFontSizeMultiplier={1.1}>
            {count > 99 ? '99+' : count}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Sayfa iskeleti: güvenli alan + başlık + kaydırılabilir içerik. */
/** `bareFooter`: alt şerit kendi arka planını ve güvenli alan boşluğunu çizer (ör. ana ekranın alt menüsü). */
export function Screen({
  header,
  children,
  footer,
  bareFooter,
}: {
  header: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  bareFooter?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const klavyeAcik = useKlavyeAcik();
  const { ref, onScroll, scrollEventThrottle } = useKlavyeKaydirma();
  // Klavye açılınca alan daralır (alt şerit de klavyenin üstüne çıkar), odaktaki kutu görünür alana kayar.
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: Brand.black, paddingTop: insets.top }}>
      {header}
      <ScrollView
        ref={ref}
        onScroll={onScroll}
        scrollEventThrottle={scrollEventThrottle}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: footer ? 20 : insets.bottom + 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {/* Alt buton sabit şeritte: listenin üstüne binmez. */}
      {footer ? bareFooter ? footer : <View style={[styles.footer, { paddingBottom: (klavyeAcik ? 0 : insets.bottom) + 14 }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

/** Marka başlığı (Bricolage Grotesque). İkinci satır sarı yazılır. */
export function H1({ children, accent, compact }: { children: ReactNode; accent?: string; compact?: boolean }) {
  return (
    <Text style={[styles.h1, compact && styles.h1Compact]} accessibilityRole="header" maxFontSizeMultiplier={compact ? 1.1 : undefined}>
      {children}
      {accent ? (
        <>
          {'\n'}
          <Text style={{ color: Brand.yellow }}>{accent}</Text>
        </>
      ) : null}
    </Text>
  );
}

export function H2({ children }: { children: ReactNode }) {
  return (
    <Text style={styles.h2} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Body({ children, style, lead }: { children: ReactNode; style?: TextStyle; lead?: boolean }) {
  return <Text style={[lead ? styles.lead : styles.body, style]}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function PrimaryButton({
  label,
  icon,
  onPress,
  disabled,
  compact,
  trailing,
}: {
  label: string;
  icon?: number;
  onPress?: () => void;
  disabled?: boolean;
  /** Daha alçak buton, yazı büyümesi sınırlı. */
  compact?: boolean;
  /** Yazının sağında gösterilecek öğe (ör. ok). */
  trailing?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.primary, compact && styles.primaryCompact, (pressed || disabled) && { opacity: 0.7 }]}>
      {icon ? <Image source={icon} style={{ width: 22, height: 22 }} tintColor={Brand.black} /> : null}
      <Text style={[styles.primaryText, compact && styles.primaryTextCompact]} numberOfLines={1} maxFontSizeMultiplier={compact ? 1.15 : 1.3}>
        {label}
      </Text>
      {trailing}
    </Pressable>
  );
}

export const brandStyles = StyleSheet.create({
  card: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: 20, padding: 18 },
});

const styles = StyleSheet.create({
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 4 },
  iconBtn: { width: TOUCH_MIN, height: TOUCH_MIN, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.yellow,
    borderWidth: 2,
    borderColor: Brand.black,
  },
  badgeText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, lineHeight: 14, color: Brand.black },
  title: { fontFamily: BrandFonts.heading, fontSize: Yazi.sayfa, color: Brand.text, marginLeft: 6 },
  titleFlex: { flex: 1 },
  h1: { fontFamily: BrandFonts.heading, fontSize: Yazi.sayac, lineHeight: 40, color: Brand.text },
  h1Compact: { fontSize: Yazi.sayac, lineHeight: 39 },
  h2: { fontFamily: BrandFonts.heading, fontSize: Yazi.sayfa, color: Brand.text, marginTop: 26, marginBottom: 10 },
  body: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.textMuted },
  lead: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.text, marginTop: 12 },
  label: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1.2, textTransform: 'uppercase', color: Brand.yellow },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: Brand.line, backgroundColor: Brand.black },
  primary: {
    height: 58,
    borderRadius: 18,
    backgroundColor: Brand.yellow,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    elevation: 8,
  },
  primaryCompact: { height: 52, borderRadius: 16, paddingHorizontal: 18 },
  primaryTextCompact: { fontSize: Yazi.kart, flexShrink: 1 },
  primaryText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.black },
});
