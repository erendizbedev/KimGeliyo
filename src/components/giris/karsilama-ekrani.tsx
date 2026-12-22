import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DugmeIkonu } from '@/components/drawer/sevdigim-ikon';
import { AuroraArkaPlan, CizgiDugme, GradyanDugme, GradyanYazi, LogoYazi } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, SAYFA_KENAR } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';

import { IkonYayi, OrnekDavetKarti } from './giris-animasyonu';
import { useKapiZili } from './use-kapi-zili';

type Props = {
  onGiris: () => void;
  onKayitOl: () => void;
  /** Açılışta kapı zili çalsın mı (varsayılan: evet). */
  zilCalsin?: boolean;
};

/**
 * Girişsiz kullanıcının ilk ekranı (Sevdiğim Tasarım 44, animasyon Tasarım 363): üstte yay üzerinde dönen 5 ikon,
 * logo ve slogan, kayan örnek davet kartı; altta yalnız iki karar: gradyan Üye ol (ana) ve çizgi Giriş yap.
 * Şifremi unuttum Giriş yap ekranındadır. Boşluk üç yere paylaşılır; 360x640 ekranda da kaydırma gerekmez.
 */
export function KarsilamaEkrani({ onGiris, onKayitOl, zilCalsin = true }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  useKapiZili(zilCalsin);

  return (
    <View style={styles.ekran}>
      <StatusBar style="light" />
      <AuroraArkaPlan yukseklik={520} />
      <ScrollView contentContainerStyle={[styles.icerik, { paddingTop: top + Bosluk.b12, paddingBottom: Math.max(bottom, 12) + Bosluk.b8 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.bosluk} />
        {/* Tasarım 363: yay üzerinde dönen 5 ikon yuvası. */}
        <IkonYayi />

        <View style={styles.slogan}>
          <LogoYazi boyut={52} />
          <GradyanYazi boyut={Yazi.sayfa + 2}>Kim geliyor, hemen gör.</GradyanYazi>
          <Text style={styles.alt}>Davet et, katılımı anında gör.</Text>
        </View>
        <OrnekDavetKarti />
        <View style={styles.bosluk} />

        <View style={styles.dugmeler}>
          <GradyanDugme testID="karsilama-kayit" etiket="Üye ol" ikon={<DugmeIkonu ad="user-plus" />} onPress={onKayitOl} yukseklik={60} />
          <CizgiDugme testID="karsilama-giris" etiket="Giriş yap" ikon={<DugmeIkonu ad="user" renk={Brand.lavanta} />} onPress={onGiris} yukseklik={60} />
          <Text style={styles.site} accessibilityElementsHidden importantForAccessibility="no">
            kimgeliyo.com
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  ekran: { flex: 1, backgroundColor: Brand.black },
  icerik: { flexGrow: 1, paddingHorizontal: SAYFA_KENAR },
  bosluk: { flexGrow: 1 },
  slogan: { alignItems: 'center', gap: Bosluk.b6, marginTop: Bosluk.b12 },
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.bolum, color: Brand.text, textAlign: 'center', marginTop: Bosluk.b4 },
  dugmeler: { paddingTop: Bosluk.b24, gap: Bosluk.b12 },
  site: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.textMuted, textAlign: 'center', marginTop: Bosluk.b4 },
});
