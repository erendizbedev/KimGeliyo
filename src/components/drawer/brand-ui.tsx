import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDrawer } from '@/components/drawer/drawer-menu';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';

/** Üst çubuk: sol üstte çekmece menü düğmesi + başlık. */
export function AppHeader({ title, accent, right }: { title: string; accent?: string; right?: ReactNode }) {
  const { open } = useDrawer();
  return (
    <View style={styles.bar}>
      <Pressable
        testID="menu-ac"
        onPress={open}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel="Menüyü aç"
        style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: Brand.surfaceRaised }]}>
        <Image source={require('@/assets/images/menu-icons/menu.png')} style={{ width: 26, height: 26 }} tintColor={Brand.text} />
      </Pressable>
      <Text style={styles.title} numberOfLines={1}>
        {title}
        {accent ? <Text style={{ color: Brand.yellow }}>{accent}</Text> : null}
      </Text>
      <View style={{ flex: 1 }} />
      {right}
    </View>
  );
}

export function IconButton({ icon, label, onPress }: { icon: number; label: string; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <Image source={icon} style={{ width: 24, height: 24 }} tintColor={Brand.text} />
    </Pressable>
  );
}

/** Sayfa iskeleti: güvenli alan + başlık + kaydırılabilir içerik. */
export function Screen({ header, children, footer }: { header: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: Brand.black, paddingTop: insets.top }}>
      {header}
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: insets.bottom + (footer ? 110 : 32) }}
        showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      {footer ? <View style={[styles.footer, { bottom: insets.bottom + 20 }]}>{footer}</View> : null}
    </View>
  );
}

/** Kalın marka başlığı (Anton). İkinci satır sarı yazılır. */
export function H1({ children, accent }: { children: ReactNode; accent?: string }) {
  return (
    <Text style={styles.h1} accessibilityRole="header">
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

export function PrimaryButton({ label, icon, onPress }: { label: string; icon?: number; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.primary, pressed && { opacity: 0.85 }]}>
      {icon ? <Image source={icon} style={{ width: 22, height: 22 }} tintColor={Brand.black} /> : null}
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}

export const brandStyles = StyleSheet.create({
  card: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: 20, padding: 18 },
});

const styles = StyleSheet.create({
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 4 },
  iconBtn: { width: TOUCH_MIN, height: TOUCH_MIN, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: BrandFonts.heading, fontSize: 26, letterSpacing: 0.3, color: Brand.text, marginLeft: 6 },
  h1: { fontFamily: BrandFonts.heading, fontSize: 40, lineHeight: 46, letterSpacing: 0.3, color: Brand.text },
  h2: { fontFamily: BrandFonts.heading, fontSize: 22, letterSpacing: 0.4, color: Brand.text, marginTop: 26, marginBottom: 10 },
  body: { fontFamily: BrandFonts.body, fontSize: 16, lineHeight: 25, color: Brand.textMuted },
  lead: { fontFamily: BrandFonts.body, fontSize: 17, lineHeight: 27, color: Brand.text, marginTop: 12 },
  label: { fontFamily: BrandFonts.bodySemiBold, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase', color: Brand.yellow },
  footer: { position: 'absolute', left: 20, right: 20 },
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
  primaryText: { fontFamily: BrandFonts.bodySemiBold, fontSize: 17, color: Brand.black },
});
