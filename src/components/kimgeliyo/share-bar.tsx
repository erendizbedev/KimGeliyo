import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/kimgeliyo/icon';
import { ShareSheet, useNotice, WHATSAPP_PATH } from '@/components/kimgeliyo/share-sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

const WHATSAPP_SOFT = '#6FCF8E';

/** Paylaşım: WhatsApp (aile grupları için) + Paylaş sayfası (sosyal medya, bağlantı kopyala, diğer). */
export function ShareBar({ message }: { message: string }) {
  const [open, setOpen] = useState(false);
  const notice = useNotice();
  async function whatsapp() {
    const text = encodeURIComponent(message);
    try {
      await Linking.openURL(`whatsapp://send?text=${text}`);
    } catch {
      await Linking.openURL(`https://wa.me/?text=${text}`).catch(() => undefined);
    }
  }
  return (
    <View style={styles.bar}>
      <Pressable onPress={whatsapp} accessibilityRole="button" accessibilityLabel="WhatsApp ile paylaş" style={({ pressed }) => [styles.btn, styles.wa, pressed && { opacity: 0.8 }]}>
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Path d={WHATSAPP_PATH} fill={WHATSAPP_SOFT} />
        </Svg>
        <Text style={styles.text}>WhatsApp</Text>
      </Pressable>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Paylaş"
        style={({ pressed }) => [styles.btn, styles.other, pressed && { opacity: 0.8 }]}>
        <Icon name="share-2" size={20} />
        <Text style={styles.text}>Paylaş</Text>
      </Pressable>
      {notice.node}
      <ShareSheet visible={open} onClose={() => setOpen(false)} message={message} onNotice={notice.show} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b14, position: 'relative' },
  btn: { flex: 1, minHeight: 52, borderRadius: Kose.k16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b8 },
  wa: { backgroundColor: Brand.surfaceRaised, borderWidth: 1.5, borderColor: Brand.line },
  other: { backgroundColor: Brand.surfaceRaised, borderWidth: 1.5, borderColor: Brand.line },
  text: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.text },
});
