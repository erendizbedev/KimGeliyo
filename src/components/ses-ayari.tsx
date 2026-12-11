import { StyleSheet, Switch, Text, View } from 'react-native';

import { Brand, BrandFonts } from '@/constants/brand';
import { useUygulamaSesleri } from '@/lib/use-ses-tercihi';

/** Profil ayarı: "Uygulama sesleri" (varsayılan açık). Marka sesleri ve sistem bildirimleri bundan etkilenmez. */
export function SesAyari() {
  const [acik, ayarla] = useUygulamaSesleri();
  return (
    <View style={styles.satir}>
      <View style={{ flex: 1 }}>
        <Text style={styles.baslik}>Uygulama sesleri</Text>
        <Text style={styles.ipucu}>Dokunuşlarda küçük sesler çalar. Bildirim sesleri telefonun bildirim ayarından kapanır.</Text>
      </View>
      <Switch
        testID="ayar-uygulama-sesleri"
        value={acik}
        onValueChange={ayarla}
        trackColor={{ false: Brand.line, true: Brand.yellow }}
        thumbColor={Brand.text}
        accessibilityLabel="Uygulama sesleri"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  baslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: 16, color: Brand.text },
  ipucu: { fontFamily: BrandFonts.body, fontSize: 13, lineHeight: 18, color: Brand.textMuted, marginTop: 2 },
});
