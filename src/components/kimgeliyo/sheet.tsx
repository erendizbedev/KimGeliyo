import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/kimgeliyo/icon';
import { CizgiDugme, GradyanDugme } from '@/components/sevdigim';
import { Yazi } from '@/constants/yazi';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { useKlavyeAcik } from '@/hooks/use-klavye';
import { Bosluk, Ikon, Kose, SAYFA_KENAR } from '@/constants/olcu';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';

/** Alttan açılan pencere. */
export function Sheet({
  visible,
  title,
  onClose,
  children,
  footer,
  tall,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  tall?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const klavyeAcik = useKlavyeAcik();
  // Android'de pencere kenardan kenara: klavye pencereyi küçültmez. "padding" paneli klavyenin üstüne
  // iter; yüzdeli yükseklikler kalan alana göre hesaplanır, içerik (ScrollView/FlatList) kendi içinde kayar.
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Pencereyi kapat" />
        <View style={[styles.panel, tall && { height: '88%' }, { paddingBottom: (klavyeAcik ? 0 : insets.bottom) + 12 }]} accessibilityViewIsModal>
          <View style={styles.grip} />
          <View style={styles.head}>
            <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={1.1} numberOfLines={1}>
              {title}
            </Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Kapat" style={styles.close} hitSlop={6}>
              <View style={styles.closeDot}>
                <Icon name="x" size={Ikon.orta * ETKIN_OLCEK} strokeWidth={2.4} color={Brand.text} />
              </View>
            </Pressable>
          </View>
          <View style={{ flexShrink: 1, flexGrow: tall ? 1 : 0 }}>{children}</View>
          {footer ? <View style={styles.alt}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function SheetButton({
  label,
  onPress,
  disabled,
  danger,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Geri alınamaz işlem (ör. silme): tehlike düğmesi. */
  danger?: boolean;
}) {
  return danger ? (
    <CizgiDugme etiket={label} onPress={onPress} kapali={disabled} yukseklik={52} renk={Brand.pembe} />
  ) : (
    <GradyanDugme etiket={label} onPress={onPress} kapali={disabled} yukseklik={52} />
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: Brand.scrim },
  panel: {
    maxHeight: '90%',
    backgroundColor: Brand.surface,
    borderTopLeftRadius: Kose.k24,
    borderTopRightRadius: Kose.k24,
    borderTopWidth: 1,
    borderColor: Brand.line,
  },
  grip: { alignSelf: 'center', width: 36, height: 4, borderRadius: Kose.k4, backgroundColor: Brand.line, marginTop: Bosluk.b8 },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: SAYFA_KENAR, paddingRight: Bosluk.b12, paddingTop: Bosluk.b4, paddingBottom: Bosluk.b8 },
  title: { flex: 1, fontFamily: BrandFonts.display, fontSize: Yazi.sayfa, lineHeight: 28, letterSpacing: -0.3, color: Brand.text },
  alt: { paddingHorizontal: SAYFA_KENAR, paddingTop: Bosluk.b12 },
  close: { width: TOUCH_MIN, height: TOUCH_MIN, alignItems: 'center', justifyContent: 'center' },
  closeDot: { width: 36, height: 36, borderRadius: Kose.tam, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
});
