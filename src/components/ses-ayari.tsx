import { StyleSheet, Switch, Text, View } from 'react-native';

import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { sesCal } from '@/lib/ses';
import { useUygulamaSesleri } from '@/lib/use-ses-tercihi';
import { Bosluk } from '@/constants/olcu';

/** Profil ayarı: "Uygulama sesleri" (varsayılan açık, sunucuda saklanır). Marka sesleri ve sistem bildirimleri bundan etkilenmez. */
export function SesAyari() {
  const [acik, ayarla, hata] = useUygulamaSesleri();
  return (
    <View style={styles.satir}>
      <View style={{ flex: 1 }}>
        <Text style={styles.baslik}>Uygulama sesleri</Text>
        <Text style={styles.ipucu}>Dokunuşlarda küçük sesler çalar. Bildirim sesleri telefonun bildirim ayarından kapanır.</Text>
        {hata ? (
          <Text style={styles.hata} accessibilityLiveRegion="polite">
            Ayar kaydedilemedi. İnternet bağlantını kontrol edip tekrar dene.
          </Text>
        ) : null}
      </View>
      <Switch
        testID="ayar-uygulama-sesleri"
        value={acik}
        onValueChange={(v) => {
          ayarla(v);
          if (v) sesCal('ayar_anahtari');
        }}
        trackColor={{ false: Brand.line, true: Brand.yellow }}
        thumbColor={Brand.text}
        accessibilityLabel="Uygulama sesleri"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  baslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.text },
  ipucu: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.textMuted, marginTop: Bosluk.b2 },
  hata: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.danger, marginTop: Bosluk.b4 },
});
