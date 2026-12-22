import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { LogoYazi } from '@/components/kimgeliyo/logo';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';

/** Kapak oranı (16:9). */
const ORAN = 16 / 9;

/**
 * Etkinlik detayında üstteki kapak (9.15, Tasarım 360): görsel varsa o, yoksa aynı alanda
 * KimGeliyo? logosu (resmi logo yazısı, seçim 4).
 */
export function EtkinlikKapak({ uri, testID = 'etkinlik-kapak' }: { uri: string | null; testID?: string }) {
  return (
    <View style={styles.kapak} testID={testID} accessible accessibilityLabel={uri ? 'Etkinlik görseli' : 'KimGeliyo? logosu'}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <View style={styles.logoAlan}>
          <LogoYazi yukseklik={44} />
        </View>
      )}
    </View>
  );
}

/**
 * Etkinlik Oluştur'un üstündeki isteğe bağlı "Etkinlik görseli ekle" kesik çizgili kartı (Tasarım 359).
 * Görsel seçilince önizleme ve "Kaldır" görünür.
 */
export function KapakSecici({
  uri,
  yukleniyor,
  onSec,
  onKaldir,
}: {
  uri: string | null;
  yukleniyor?: boolean;
  onSec: () => void;
  onKaldir: () => void;
}) {
  if (uri) {
    return (
      <View style={styles.kapak} testID="kapak-onizleme">
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
        <View style={styles.dugmeler}>
          <Pressable onPress={onSec} style={styles.kucukDugme} accessibilityRole="button" accessibilityLabel="Görseli değiştir" testID="kapak-degistir" hitSlop={8}>
            <Icon name="camera" size={16} color={Brand.text} />
          </Pressable>
          <Pressable onPress={onKaldir} style={styles.kucukDugme} accessibilityRole="button" accessibilityLabel="Görseli kaldır" testID="kapak-kaldir" hitSlop={8}>
            <Icon name="x" size={16} color={Brand.text} />
          </Pressable>
        </View>
      </View>
    );
  }
  return (
    <Pressable
      onPress={onSec}
      disabled={yukleniyor}
      style={({ pressed }) => [styles.bos, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
      accessibilityLabel="Etkinlik görseli ekle, isteğe bağlı"
      testID="kapak-ekle">
      <View style={styles.ikon}>
        <Icon name="camera" size={22} color={Brand.lavanta} />
      </View>
      <Text style={styles.baslik} maxFontSizeMultiplier={1.2}>
        {yukleniyor ? 'Görsel hazırlanıyor…' : 'Etkinlik görseli ekle'}
      </Text>
      <Text style={styles.alt} maxFontSizeMultiplier={1.2}>
        İsteğe bağlı · eklemezsen KimGeliyo? logosu görünür
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kapak: { width: '100%', aspectRatio: ORAN, borderRadius: Kose.k20, overflow: 'hidden', backgroundColor: Brand.surfaceRaised, borderWidth: 1, borderColor: Brand.line },
  logoAlan: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.lavantaZemin },
  dugmeler: { position: 'absolute', top: Bosluk.b10, right: Bosluk.b10, flexDirection: 'row', gap: Bosluk.b8 },
  kucukDugme: { width: 34, height: 34, borderRadius: Kose.tam, backgroundColor: Brand.scrim, alignItems: 'center', justifyContent: 'center' },
  bos: {
    minHeight: 120,
    borderRadius: Kose.k20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Brand.lavanta,
    backgroundColor: Brand.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b6,
    padding: Bosluk.b16,
  },
  ikon: { width: 44, height: 44, borderRadius: Kose.k12, backgroundColor: Brand.lavantaZemin, alignItems: 'center', justifyContent: 'center' },
  baslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, textAlign: 'center' },
});
