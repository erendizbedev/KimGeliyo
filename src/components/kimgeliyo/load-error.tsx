import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CizgiDugme, IkonKutu, Kart } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { Bosluk } from '@/constants/olcu';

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
    <Kart testID={testID} style={styles.kart}>
      <View style={styles.ust} accessibilityRole="alert">
        <IkonKutu ikon="wifi-off" ton="seftali" boyut={48} />
        <View style={styles.yazilar}>
          <Text style={styles.title} maxFontSizeMultiplier={1.3}>
            Bağlantı kurulamadı
          </Text>
          <Text style={styles.text} maxFontSizeMultiplier={1.3}>
            {message || 'İnternetini kontrol edip tekrar dene.'}
          </Text>
        </View>
      </View>
      <CizgiDugme etiket="Tekrar dene" yukseklik={52} yukleniyor={busy} onPress={retry} />
    </Kart>
  );
}

const styles = StyleSheet.create({
  kart: { gap: Bosluk.b14 },
  ust: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  yazilar: { flex: 1, minWidth: 0, gap: Bosluk.b2 },
  title: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  text: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted },
});
