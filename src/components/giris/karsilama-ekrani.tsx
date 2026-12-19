import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { ErrorText, Field, type TextInputRef } from '@/components/auth-ui';
import { Dugme } from '@/components/ui/dugme';
import { Brand } from '@/constants/brand';
import { Marka, MarkaFont } from '@/constants/marka';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { acilisSesiniAtla, sesCal } from '@/lib/ses';

import { DusenHarfler } from './dusen-harfler';
import { KAPI_SANAT_ORAN, KAPI_SANAT_SVG } from './kapi-svg';
import { useKapiZili } from './use-kapi-zili';
import { useMarkaFontlari } from './use-marka-fontlari';

type Props = {
  onKayitOl: () => void;
  onSifremiUnuttum: () => void;
  /** Açılışta kapı zili çalsın mı (varsayılan: evet). */
  zilCalsin?: boolean;
};

const LOGO_YUKSEKLIK = 190;

/**
 * Girişsiz kullanıcının ilk gördüğü ekran (Tasarım 13): logo, "Giriş yap | Kayıt ol" sekmesi
 * ve doğrudan giriş formu. Sarı renk yalnızca asıl "Giriş yap" butonunda; seçili sekme koyu gri.
 */
export function KarsilamaEkrani({ onKayitOl, onSifremiUnuttum, zilCalsin = true }: Props) {
  const fontlar = useMarkaFontlari();
  const { top, bottom } = useSafeAreaInsets();
  useKapiZili(zilCalsin);
  const { signIn } = useAuth();
  const [kullanici, setKullanici] = useState('');
  const [sifre, setSifre] = useState('');
  const [hata, setHata] = useState('');
  const [yukleniyor, setYukleniyor] = useState(false);
  const sifreRef = useRef<TextInputRef>(null);

  async function girisYap() {
    if (yukleniyor) return;
    setHata('');
    if (!kullanici.trim() || !sifre) return setHata('Kullanıcı adını ve şifreni yaz.');
    setYukleniyor(true);
    try {
      acilisSesiniAtla();
      await signIn(kullanici, sifre); // Başarılıysa yönlendirme otomatik.
      sesCal('giris_basarili');
    } catch (e) {
      setHata(errorToMessage(e));
    } finally {
      setYukleniyor(false);
    }
  }

  return (
    <KeyboardAvoidingView style={stil.ekran} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={[stil.icerik, { paddingTop: top + 24, paddingBottom: Math.max(bottom, 12) + 16 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={stil.logo}>
          <SvgXml xml={KAPI_SANAT_SVG} width={LOGO_YUKSEKLIK * KAPI_SANAT_ORAN} height={LOGO_YUKSEKLIK} accessibilityLabel="Kim Geliyo?" />
        </View>

        {fontlar && (
          <>
            <View style={stil.sekmeler} accessibilityRole="tablist">
              <View style={[stil.sekme, stil.sekmeSecili]} accessibilityRole="tab" accessibilityState={{ selected: true }}>
                <Text style={[stil.sekmeYazi, stil.sekmeYaziSecili]}>Giriş yap</Text>
              </View>
              <Pressable style={stil.sekme} accessibilityRole="tab" accessibilityState={{ selected: false }} onPress={onKayitOl}>
                <Text style={stil.sekmeYazi}>Kayıt ol</Text>
              </Pressable>
            </View>

            <Field
              testID="giris-kullanici"
              label="Kullanıcı adı"
              value={kullanici}
              onChangeText={setKullanici}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => sifreRef.current?.focus()}
            />
            <Field
              ref={sifreRef}
              testID="giris-sifre"
              label="Şifre"
              value={sifre}
              onChangeText={setSifre}
              secureTextEntry
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={girisYap}
            />
            <Pressable testID="giris-sifremi-unuttum" onPress={onSifremiUnuttum} hitSlop={10} style={stil.unuttum}>
              <Text style={stil.unuttumYazi}>Şifremi unuttum</Text>
            </Pressable>
            <ErrorText>{hata}</ErrorText>
            <Dugme testID="giris-gonder" etiket="Giriş yap" tur="ana" yukleniyor={yukleniyor} onPress={girisYap} yukseklik={56} />

            <View style={stil.bosluk} />
            <Text style={stil.slogan}>
              Tek tek arama, <Text style={stil.sloganVurgu}>kim geliyo gör!</Text>
            </Text>
          </>
        )}
      </ScrollView>
      <DusenHarfler />
    </KeyboardAvoidingView>
  );
}

const stil = StyleSheet.create({
  ekran: { flex: 1, backgroundColor: Marka.siyah },
  icerik: { flexGrow: 1, paddingHorizontal: 24 },
  logo: { alignItems: 'center', marginBottom: 24 },
  sekmeler: { flexDirection: 'row', backgroundColor: Brand.surface, borderRadius: 12, padding: 4, marginBottom: 22 },
  sekme: { flex: 1, minHeight: 44, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  sekmeSecili: { backgroundColor: Brand.line },
  sekmeYazi: { fontFamily: MarkaFont.kalin, fontSize: 15, color: Brand.textMuted },
  sekmeYaziSecili: { color: Brand.text },
  unuttum: { alignSelf: 'flex-end', marginTop: -2, marginBottom: 16 },
  unuttumYazi: { fontFamily: MarkaFont.kalin, fontSize: 13, color: Marka.sari },
  bosluk: { flex: 1, minHeight: 24 },
  slogan: { fontFamily: MarkaFont.orta, fontSize: Yazi.metin - 1, color: Marka.gri, textAlign: 'center' },
  sloganVurgu: { fontFamily: MarkaFont.kalin, color: Marka.sari },
});
