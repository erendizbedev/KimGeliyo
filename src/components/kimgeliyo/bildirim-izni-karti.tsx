import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CizgiDugme, IkonKutu, Kart } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { bildirimKartiGorunsunMu, type BildirimIzni } from '@/lib/bildirim-izni';
import { bildirimIzniDurumu, bildirimIzniIste, bildirimKartiKapatildiMi, bildirimKartiniKapat } from '@/lib/bildirim-izni-native';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { Bosluk } from '@/constants/olcu';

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
    <Kart dolgu={Bosluk.b16} testID="bildirim-izni-karti">
      <View style={styles.ust}>
        <IkonKutu ikon="bell-ring" ton="lavanta" boyut={48} />
        <View style={styles.yazilar}>
          <Text style={styles.baslik} maxFontSizeMultiplier={1.25}>
            Kim geldiğini anında öğren
          </Text>
          <Text style={styles.alt} maxFontSizeMultiplier={1.25}>
            Yanıt gelince ve etkinlik yaklaşınca haber verelim.
          </Text>
        </View>
      </View>
      <View style={styles.dugmeler}>
        <CizgiDugme etiket="Şimdi değil" yukseklik={48} renk={Brand.textMuted} onPress={kapat} testID="bildirim-izni-simdi-degil" style={styles.dugme} />
        <CizgiDugme etiket="Bildirimleri aç" yukseklik={48} renk={Brand.lavanta} onPress={ac} testID="bildirim-izni-ac" style={[styles.dugme, styles.ac]} />
      </View>
    </Kart>
  );
}

const styles = StyleSheet.create({
  ust: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  yazilar: { flex: 1, minWidth: 0 },
  baslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, lineHeight: 22, letterSpacing: -0.2, color: Brand.text },
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, marginTop: Bosluk.b2 },
  dugmeler: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10, marginTop: Bosluk.b12 },
  dugme: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  ac: { borderColor: Brand.lavanta },
});
