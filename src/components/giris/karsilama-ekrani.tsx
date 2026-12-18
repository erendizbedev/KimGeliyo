import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { Marka, MarkaFont } from '@/constants/marka';
import { Yazi } from '@/constants/yazi';

import { KAPI_SANAT_ORAN, KAPI_SANAT_SVG } from './kapi-svg';
import { MarkaButon } from './marka-buton';
import { useKapiZili } from './use-kapi-zili';
import { useMarkaFontlari } from './use-marka-fontlari';

type Props = {
  onGirisYap: () => void;
  onHesapOlustur: () => void;
  /** Açılışta kapı zili çalsın mı (varsayılan: evet). */
  zilCalsin?: boolean;
};

/** Girişsiz kullanıcının ilk gördüğü "Aralık kapı" karşılama ekranı. */
export function KarsilamaEkrani({ onGirisYap, onHesapOlustur, zilCalsin = true }: Props) {
  const fontlar = useMarkaFontlari();
  const alt = useSafeAreaInsets().bottom;
  useKapiZili(zilCalsin);
  const [alan, setAlan] = useState({ g: 0, y: 0 });
  // Çizimi kırpmadan alana sığdır.
  const yukseklik = Math.min(alan.y, alan.g / KAPI_SANAT_ORAN);
  const genislik = yukseklik * KAPI_SANAT_ORAN;

  return (
    <View style={stil.ekran}>
      <StatusBar style="light" />
      <View style={stil.sanatAlani} onLayout={(e) => setAlan({ g: e.nativeEvent.layout.width, y: e.nativeEvent.layout.height - 56 })}>
        {yukseklik > 0 && <SvgXml xml={KAPI_SANAT_SVG} width={genislik} height={yukseklik} accessibilityLabel="Kim Geliyo?" />}
      </View>
      {fontlar && (
        <View style={[stil.butonlar, { paddingBottom: Math.max(alt, 12) + 8 }]}>
          <Text style={stil.slogan}>Tek tek arama, kim geliyo gör!</Text>
          <View style={stil.sira}>
            <View style={stil.yarim}>
              <MarkaButon etiket="Giriş yap" tur="cerceve" onPress={onGirisYap} />
            </View>
            <View style={stil.yarim}>
              <MarkaButon etiket="Kayıt ol" onPress={onHesapOlustur} />
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const stil = StyleSheet.create({
  ekran: { flex: 1, backgroundColor: Marka.siyah },
  sanatAlani: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 48, paddingBottom: 8 },
  butonlar: { paddingHorizontal: 24 },
  slogan: { fontFamily: MarkaFont.kalin, fontSize: Yazi.metin, color: Marka.sari, textAlign: 'center', marginBottom: 24 },
  sira: { flexDirection: 'row', gap: 12 },
  yarim: { flex: 1 },
});
