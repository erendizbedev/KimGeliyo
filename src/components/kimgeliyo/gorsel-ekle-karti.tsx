import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { pickEventImage, prepareEventImage } from '@/lib/avatar';
import { errorToMessage } from '@/lib/errors';

export type SecilenGorsel = { uri: string; base64: string };

/**
 * Etkinlik oluştur'un üstündeki kesik çizgili "Görsel ekle · isteğe bağlı" satırı (Tasarım 359, ince hâli).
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

  function kaldir() {
    setHata('');
    onChange(null);
  }

  if (value) {
    return (
      <View>
        <View style={styles.dolu} testID="gorsel-onizleme">
          <Image source={{ uri: value.uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
          <View style={styles.eylemler}>
            <Pressable onPress={sec} disabled={busy} style={styles.kucukDugme} accessibilityRole="button" accessibilityLabel="Görseli değiştir" testID="gorsel-degistir" hitSlop={6}>
              {busy ? <ActivityIndicator size="small" color={Brand.text} /> : <Text style={styles.kucukYazi} maxFontSizeMultiplier={1.3}>Değiştir</Text>}
            </Pressable>
            <Pressable onPress={kaldir} disabled={busy} style={styles.kucukDugme} accessibilityRole="button" accessibilityLabel="Görseli kaldır" testID="gorsel-kaldir" hitSlop={6}>
              <Text style={styles.kucukYazi} maxFontSizeMultiplier={1.3}>Kaldır</Text>
            </Pressable>
          </View>
        </View>
        {hata ? <Text style={styles.hata} accessibilityLiveRegion="polite">{hata}</Text> : null}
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
        {busy ? <ActivityIndicator size="small" color={Brand.lavanta} /> : <Icon name="image" size={Ikon.buyuk * ETKIN_OLCEK} color={Brand.lavanta} strokeWidth={2} />}
        <Text style={styles.baslik} numberOfLines={2} maxFontSizeMultiplier={1.3}>
          Görsel ekle<Text style={styles.alt}> · isteğe bağlı</Text>
        </Text>
      </Pressable>
      {hata ? <Text style={styles.hata} accessibilityLiveRegion="polite">{hata}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b10,
    minHeight: 58,
    paddingVertical: Bosluk.b8,
    paddingHorizontal: Bosluk.b16,
    borderRadius: Kose.k20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Brand.lavanta,
    backgroundColor: Brand.surface,
    marginTop: Bosluk.b8,
  },
  baslik: { flex: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  dolu: { width: '100%', aspectRatio: 2.2, borderRadius: Kose.k20, overflow: 'hidden', backgroundColor: Brand.surface, marginTop: Bosluk.b8 },
  eylemler: { position: 'absolute', right: Bosluk.b8, bottom: Bosluk.b8, flexDirection: 'row', gap: Bosluk.b8 },
  kucukDugme: { minHeight: TOUCH_MIN, paddingHorizontal: Bosluk.b12, justifyContent: 'center', borderRadius: Kose.tam, backgroundColor: Brand.scrim },
  kucukYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  hata: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.pembe, marginTop: Bosluk.b6 },
});
