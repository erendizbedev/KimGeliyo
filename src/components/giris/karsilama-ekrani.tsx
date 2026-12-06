import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { Marka } from '@/constants/marka';

import { KAPI_SANAT_ORAN, KAPI_SANAT_SVG } from './kapi-svg';
import { MarkaButon } from './marka-buton';
import { TelefonIkon } from './telefon-ikon';
import { useKapiZili } from './use-kapi-zili';
import { useMarkaFontlari } from './use-marka-fontlari';

type Props = {
  onGirisYap: () => void;
  onHesapOlustur: () => void;
  onTelefonla: () => void;
  /** Açılışta kapı zili çalsın mı (varsayılan: evet). */
  zilCalsin?: boolean;
};

/** Girişsiz kullanıcının ilk gördüğü "Aralık kapı" karşılama ekranı. */
export function KarsilamaEkrani({ onGirisYap, onHesapOlustur, onTelefonla, zilCalsin = true }: Props) {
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
          <MarkaButon etiket="Giriş yap" onPress={onGirisYap} />
          <MarkaButon etiket="Hesap oluştur" tur="cerceve" onPress={onHesapOlustur} />
          <MarkaButon etiket="Telefonumla giriş yap" tur="koyu" ikon={<TelefonIkon renk={Marka.sari} />} onPress={onTelefonla} />
        </View>
      )}
    </View>
  );
}

const stil = StyleSheet.create({
  ekran: { flex: 1, backgroundColor: Marka.siyah },
  sanatAlani: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 48, paddingBottom: 8 },
  butonlar: { paddingHorizontal: 24, gap: 10 },
});
