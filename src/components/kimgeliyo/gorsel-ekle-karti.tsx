import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { pickEventImage, prepareEventImage } from '@/lib/avatar';
import { errorToMessage } from '@/lib/errors';

export type SecilenGorsel = { uri: string; base64: string };

/**
 * Etkinlik Oluştur'un üstündeki kesik çizgili "Etkinlik görseli ekle" kartı (Tasarım 359).
 * İsteğe bağlı; seçilen görsel küçültülüp JPEG'e çevrilir, etkinlik oluşunca yüklenir.
 */
export function GorselEkleKarti({ value, onChange }: { value: SecilenGorsel | null; onChange: (v: SecilenGorsel | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [hata, setHata] = useState('');

  async function sec() {
    if (busy) return;
    setHata('');
    try {
      const asset = await pickEventImage();
      if (!asset) return;
      setBusy(true);
      onChange({ uri: asset.uri, base64: await prepareEventImage(asset) });
    } catch (e) {
      setHata(errorToMessage(e, 'Görsel eklenemedi.'));
    } finally {
      setBusy(false);
    }
  }

  if (value) {
    return (
      <View style={styles.dolu} testID="gorsel-onizleme">
        <Image source={{ uri: value.uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
        <View style={styles.eylemler}>
          <Pressable onPress={sec} style={styles.kucukDugme} accessibilityRole="button" accessibilityLabel="Görseli değiştir" testID="gorsel-degistir" hitSlop={6}>
            <Text style={styles.kucukYazi}>Değiştir</Text>
          </Pressable>
          <Pressable onPress={() => onChange(null)} style={styles.kucukDugme} accessibilityRole="button" accessibilityLabel="Görseli kaldır" testID="gorsel-kaldir" hitSlop={6}>
            <Text style={styles.kucukYazi}>Kaldır</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  return (
    <View>
      <Pressable
        testID="gorsel-ekle"
        onPress={sec}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Etkinlik görseli ekle. İsteğe bağlı; eklemezsen KimGeliyo? logosu görünür"
        style={({ pressed }) => [styles.bos, pressed && { opacity: 0.8 }]}>
        {busy ? <ActivityIndicator color={Brand.lavanta} /> : <Icon name="image" size={30} color={Brand.lavanta} strokeWidth={2} />}
        <Text style={styles.baslik}>Etkinlik görseli ekle</Text>
        <Text style={styles.alt} numberOfLines={2}>
          İsteğe bağlı · Eklemezsen KimGeliyo? logosu görünür
        </Text>
      </Pressable>
      {hata ? <Text style={styles.hata}>{hata}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bos: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b4,
    minHeight: 104,
    paddingVertical: Bosluk.b14,
    paddingHorizontal: Bosluk.b12,
    borderRadius: Kose.k20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Brand.lavanta,
    backgroundColor: Brand.surface,
    marginTop: Bosluk.b12,
  },
  baslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text, marginTop: Bosluk.b4 },
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, textAlign: 'center' },
  dolu: { width: '100%', aspectRatio: 16 / 9, borderRadius: Kose.k20, overflow: 'hidden', backgroundColor: Brand.surface, marginTop: Bosluk.b12 },
  eylemler: { position: 'absolute', right: Bosluk.b8, bottom: Bosluk.b8, flexDirection: 'row', gap: Bosluk.b8 },
  kucukDugme: { minHeight: TOUCH_MIN - 8, paddingHorizontal: Bosluk.b12, justifyContent: 'center', borderRadius: Kose.tam, backgroundColor: Brand.scrim },
  kucukYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.text },
  hata: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.pembe, marginTop: Bosluk.b6 },
});
