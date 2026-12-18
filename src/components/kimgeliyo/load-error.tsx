import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

/**
 * Sunucudan okunamayınca eski veri yerine gösterilen kutu: Türkçe açıklama ve "Tekrar dene".
 * Bilgiler telefonda saklanmadığı için bağlantı yokken liste boş kalır.
 */
export function LoadError({ message, onRetry, testID }: { message: string; onRetry: () => Promise<unknown> | void; testID?: string }) {
  const [busy, setBusy] = useState(false);
  const retry = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onRetry();
    } catch {
      // Hata metni çağıran ekranda güncellenir.
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.box} accessibilityRole="alert" testID={testID}>
      <Text style={styles.title}>Bağlantı kurulamadı</Text>
      <Text style={styles.text}>{message || 'İnternet bağlantısı yok ya da sunucuya ulaşılamadı.'}</Text>
      <Pressable
        onPress={retry}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Tekrar dene"
        style={({ pressed }) => [styles.btn, (pressed || busy) && { opacity: 0.75 }]}>
        {busy ? <ActivityIndicator color={Brand.black} /> : <Text style={styles.btnText}>Tekrar dene</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: Bosluk.b16, padding: Bosluk.b16, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.danger, backgroundColor: Brand.surface, gap: Bosluk.b8 },
  title: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.text },
  text: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.textMuted },
  btn: { minHeight: TOUCH_MIN, borderRadius: Kose.k12, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center', marginTop: Bosluk.b4 },
  btnText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.black },
});
