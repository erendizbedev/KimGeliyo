import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { brandStyles } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { bildirimKartiGorunsunMu, type BildirimIzni } from '@/lib/bildirim-izni';
import { bildirimIzniDurumu, bildirimIzniIste, bildirimKartiKapatildiMi, bildirimKartiniKapat } from '@/lib/bildirim-izni-native';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { Bosluk, Kose } from '@/constants/olcu';

/**
 * "Kim geldiğini anında öğren" kartı (Doktor onayladı, 16 Ara 2026; tasarim/yetenek-onerileri/32-bildirim-izni.png).
 * İlk etkinlik oluşturulduktan sonra ana sayfada bildirim izni ister. "Şimdi değil" ya da
 * "Bildirimleri aç" sonrası bir daha görünmez.
 */
export function BildirimIzniKarti({ events }: { events: KimGeliyoEvent[] }) {
  const [izin, setIzin] = useState<BildirimIzni | null>(null);
  const [kapatildi, setKapatildi] = useState<boolean | null>(null);

  useEffect(() => {
    let aktif = true;
    void bildirimKartiKapatildiMi().then((k) => aktif && setKapatildi((v) => v || k));
    return () => {
      aktif = false;
    };
  }, []);

  // Ekran her açıldığında izne tekrar bakılır (ayarlardan açılmış olabilir).
  useFocusEffect(
    useCallback(() => {
      let aktif = true;
      void bildirimIzniDurumu().then((i) => aktif && setIzin(i));
      return () => {
        aktif = false;
      };
    }, []),
  );

  const kapat = useCallback(() => {
    setKapatildi(true);
    void bildirimKartiniKapat();
  }, []);

  const ac = useCallback(() => {
    kapat();
    void bildirimIzniIste(events).then(() => bildirimIzniDurumu().then(setIzin));
  }, [events, kapat]);

  if (!bildirimKartiGorunsunMu({ izin, kapatildi, events })) return null;

  return (
    <View style={[brandStyles.card, styles.kart]} testID="bildirim-izni-karti">
      <View style={styles.ust}>
        <View style={styles.ikon}>
          <Icon name="bell-ring" size={26} color={Brand.yellow} />
        </View>
        <Text style={styles.baslik} maxFontSizeMultiplier={1.2}>
          Kim geldiğini anında öğren
        </Text>
      </View>
      <Text style={styles.alt} maxFontSizeMultiplier={1.2}>
        Yanıt gelince ve buluşma yaklaşınca haber verelim.
      </Text>
      <Dugme etiket="Bildirimleri aç" onPress={ac} style={styles.dugme} testID="bildirim-izni-ac" />
      <Pressable
        onPress={kapat}
        accessibilityRole="button"
        testID="bildirim-izni-simdi-degil"
        hitSlop={8}
        style={({ pressed }) => [styles.simdiDegil, pressed && { opacity: 0.7 }]}>
        <Text style={styles.simdiDegilYazi} maxFontSizeMultiplier={1.2}>
          Şimdi değil
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  kart: { marginTop: Bosluk.b18 },
  ust: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  ikon: { width: 52, height: 52, borderRadius: Kose.k16, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  baslik: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, lineHeight: YaziSatir.vurgu, color: Brand.text },
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.textMuted, marginTop: Bosluk.b14 },
  dugme: { marginTop: Bosluk.b16, borderRadius: Kose.tam },
  simdiDegil: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: Bosluk.b16, marginTop: Bosluk.b4 },
  simdiDegilYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.govde, color: Brand.textMuted },
});
