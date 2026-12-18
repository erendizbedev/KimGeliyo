import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/kimgeliyo/icon';
import { Dugme } from '@/components/ui/dugme';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { useKlavyeAcik } from '@/hooks/use-klavye';
import { Bosluk, Kose } from '@/constants/olcu';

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
                <Icon name="x" size={16} strokeWidth={2.4} color={Brand.text} />
              </View>
            </Pressable>
          </View>
          <View style={{ flexShrink: 1, flexGrow: tall ? 1 : 0 }}>{children}</View>
          {footer ? <View style={{ paddingHorizontal: Bosluk.b20, paddingTop: Bosluk.b12 }}>{footer}</View> : null}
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
  return <Dugme etiket={label} tur={danger ? 'tehlike' : 'ana'} onPress={onPress} kapali={disabled} yukseklik={50} maxFontSizeMultiplier={1.15} />;
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: Brand.scrim },
  panel: {
    maxHeight: '90%',
    backgroundColor: Brand.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1.5,
    borderColor: Brand.line,
  },
  grip: { alignSelf: 'center', width: 36, height: 4, borderRadius: Kose.k4, backgroundColor: Brand.line, marginTop: Bosluk.b8 },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: Bosluk.b20, paddingRight: Bosluk.b8, paddingTop: Bosluk.b4, paddingBottom: Bosluk.b8 },
  title: { flex: 1, fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: YaziSatir.baslik, letterSpacing: 0.3, color: Brand.text },
  close: { width: TOUCH_MIN, height: TOUCH_MIN, alignItems: 'center', justifyContent: 'center' },
  closeDot: { width: 32, height: 32, borderRadius: Kose.k16, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
});
