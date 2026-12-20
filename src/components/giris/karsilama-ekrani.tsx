import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DugmeIkonu } from '@/components/drawer/sevdigim-ikon';
import { AuroraArkaPlan, CizgiDugme, GradyanDugme, GradyanYazi, LogoYazi } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';

import { IkonYayi, OrnekDavetKarti } from './giris-animasyonu';
import { useKapiZili } from './use-kapi-zili';

type Props = {
  onGiris: () => void;
  onTelefon: () => void;
  onKayitOl: () => void;
  onSifremiUnuttum: () => void;
  /** Açılışta kapı zili çalsın mı (varsayılan: evet). */
  zilCalsin?: boolean;
};

/**
 * Girişsiz kullanıcının ilk ekranı (Sevdiğim Tasarım 44, animasyon Tasarım 363): üstte yay üzerinde dönen 5 ikon,
 * logo ve slogan, kayan örnek davet kartı;
 * altta gradyan ana düğme (Giriş yap → kullanıcı adı formu), çerçeveli Telefonla giriş, gradyan kenarlı Üye ol, lavanta Şifremi unuttum.
 */
export function KarsilamaEkrani({ onGiris, onTelefon, onKayitOl, onSifremiUnuttum, zilCalsin = true }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  useKapiZili(zilCalsin);

  return (
    <View style={styles.ekran}>
      <StatusBar style="light" />
      <AuroraArkaPlan yukseklik={520} />
      <ScrollView contentContainerStyle={[styles.icerik, { paddingTop: top + Bosluk.b32, paddingBottom: Math.max(bottom, 12) + Bosluk.b12 }]} showsVerticalScrollIndicator={false}>
        {/* Tasarım 363: yay üzerinde dönen 5 ikon yuvası. */}
        <IkonYayi />

        <View style={styles.slogan}>
          <LogoYazi boyut={52} />
          <GradyanYazi boyut={Yazi.sayfa + 2}>Kim geliyor, hemen gör.</GradyanYazi>
          <Text style={styles.alt}>Davet et, katılımı anında gör.</Text>
        </View>
        <OrnekDavetKarti />

        <View style={styles.dugmeler}>
          <GradyanDugme testID="karsilama-giris" etiket="Giriş yap" ikon={<DugmeIkonu ad="user" />} onPress={onGiris} yukseklik={60} />
          <CizgiDugme testID="karsilama-telefon" etiket="Telefonla giriş" ikon="phone" ikonRengi={Brand.lavanta} onPress={onTelefon} yukseklik={60} />
          <Text style={styles.soru}>Hesabın yok mu?</Text>
          <CizgiDugme testID="karsilama-kayit" etiket="Üye ol" ikon={<DugmeIkonu ad="user-plus" renk={Brand.nane} />} onPress={onKayitOl} yukseklik={60} />
          <Pressable testID="karsilama-sifremi-unuttum" onPress={onSifremiUnuttum} accessibilityRole="link" accessibilityLabel="Şifremi unuttum" hitSlop={8} style={styles.unuttum}>
            <Text style={styles.unuttumYazi}>Şifremi unuttum</Text>
          </Pressable>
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
  icerik: { flexGrow: 1, paddingHorizontal: Bosluk.b24 },
  slogan: { alignItems: 'center', gap: Bosluk.b6, marginTop: Bosluk.b16 },
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.bolum, color: Brand.text, textAlign: 'center', marginTop: Bosluk.b4 },
  dugmeler: { marginTop: 'auto', paddingTop: Bosluk.b32, gap: Bosluk.b14 },
  soru: { fontFamily: BrandFonts.body, fontSize: Yazi.kart + 1, color: Brand.text, textAlign: 'center', marginTop: Bosluk.b4 },
  unuttum: { alignSelf: 'center', minHeight: 48, justifyContent: 'center' },
  unuttumYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.lavanta, textDecorationLine: 'underline' },
  site: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.textMuted, textAlign: 'center' },
});
