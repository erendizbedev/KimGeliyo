import { useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/kimgeliyo/icon';
import { ShareSheet, useNotice, WHATSAPP_PATH } from '@/components/kimgeliyo/share-sheet';
import { OkIsareti } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';

/** Paylaşım (Sevdiğim Tasarım 49 "Bağlantı paylaş"): WhatsApp satırı + diğer seçenekler (sosyal medya, kopyala). */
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
      <PaylasSatiri
        etiket="WhatsApp ile paylaş"
        a11y="WhatsApp ile paylaş"
        zemin={Brand.naneZemin}
        ikon={
          <Svg width={Ikon.buyuk * ETKIN_OLCEK} height={Ikon.buyuk * ETKIN_OLCEK} viewBox="0 0 24 24">
            <Path d={WHATSAPP_PATH} fill={Brand.nane} />
          </Svg>
        }
        onPress={() => void whatsapp()}
      />
      <PaylasSatiri etiket="Diğer seçenekler" a11y="Paylaş" zemin={Brand.lavantaZemin} ikon={<Icon name="link" size={Ikon.buyuk * ETKIN_OLCEK} color={Brand.lavanta} />} onPress={() => setOpen(true)} />
      {notice.node}
      <ShareSheet visible={open} onClose={() => setOpen(false)} message={message} onNotice={notice.show} />
    </View>
  );
}

function PaylasSatiri({ etiket, a11y, zemin, ikon, onPress }: { etiket: string; a11y: string; zemin: string; ikon: ReactNode; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={({ pressed }) => [styles.satir, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <View style={[styles.kutu, { backgroundColor: zemin }]}>{ikon}</View>
      <Text style={styles.text} numberOfLines={2} maxFontSizeMultiplier={1.3}>
        {etiket}
      </Text>
      <OkIsareti />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { gap: Bosluk.b10, marginTop: Bosluk.b14, position: 'relative' },
  satir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b14,
    minHeight: 60,
    paddingHorizontal: Bosluk.b12,
    paddingVertical: Bosluk.b6,
    borderRadius: Kose.k24,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  kutu: { width: 44, height: 44, borderRadius: Kose.k12, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
});
