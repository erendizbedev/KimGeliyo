import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { Marka, MarkaFont } from '@/constants/marka';
import { Yazi, YaziSatir } from '@/constants/yazi';

import { KAPI_MINI_ORAN, KAPI_MINI_SVG } from './kapi-svg';
import { MarkaButon } from './marka-buton';
import { GeriIkon, KilitIkon, OkIkon } from './telefon-ikon';
import { useMarkaFontlari } from './use-marka-fontlari';
import { Bosluk, Kose } from '@/constants/olcu';

type Props = {
  onGeri: () => void;
  /** Numara E.164 biçiminde gelir, ör. +905324180700 */
  onKodGonder: (telefon: string) => void;
  onHesapOlustur: () => void;
  gonderiliyor?: boolean;
};

/** 10 haneli numarayı "5xx xxx xx xx" biçiminde gösterir. */
function bicimle(rakamlar: string) {
  const r = rakamlar.slice(0, 10);
  return [r.slice(0, 3), r.slice(3, 6), r.slice(6, 8), r.slice(8, 10)].filter(Boolean).join(' ');
}

export function TelefonGirisEkrani({ onGeri, onKodGonder, onHesapOlustur, gonderiliyor }: Props) {
  const fontlar = useMarkaFontlari();
  const ic = useSafeAreaInsets();
  const [rakamlar, setRakamlar] = useState('');
  const gecerli = /^5\d{9}$/.test(rakamlar);

  if (!fontlar) return <View style={stil.ekran} />;

  return (
    <KeyboardAvoidingView style={stil.ekran} behavior="padding">
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={[stil.kapsayici, { paddingTop: ic.top + 20, paddingBottom: ic.bottom + 20 }]} keyboardShouldPersistTaps="handled">
        <View style={stil.ust}>
          <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={onGeri} style={stil.geri}>
            <GeriIkon renk={Marka.krem} />
          </Pressable>
          <SvgXml xml={KAPI_MINI_SVG} width={70 * KAPI_MINI_ORAN * 1.5} height={70 * 1.5} />
        </View>

        <Text style={stil.baslik}>
          Telefonumla{'\n'}
          giriş yap
        </Text>
        <Text style={stil.alt}>Numarana 6 haneli bir doğrulama kodu göndereceğiz.</Text>

        <Text style={stil.etiket}>Telefon numarası</Text>
        <View style={stil.alan}>
          <View style={stil.onek}>
            <Text style={stil.onekYazi}>TR +90</Text>
          </View>
          <TextInput
            value={bicimle(rakamlar)}
            onChangeText={(t) => setRakamlar(t.replace(/\D/g, '').replace(/^0/, '').slice(0, 10))}
            placeholder="5xx xxx xx xx"
            placeholderTextColor={Marka.soluk}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            selectionColor={Marka.sari}
            accessibilityLabel="Telefon numarası"
            style={[stil.girdi, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
            maxLength={13}
          />
        </View>
        <View style={stil.ipucu}>
          <KilitIkon renk={Marka.sari} />
          <Text style={stil.ipucuYazi}>Numaran profilinde görünmez, sadece giriş için kullanılır.</Text>
        </View>

        <View style={stil.bosluk} />

        <MarkaButon
          etiket={gonderiliyor ? 'Gönderiliyor…' : 'Kod gönder'}
          sagIkon={<OkIkon renk={Marka.siyah} />}
          devreDisi={!gecerli || gonderiliyor}
          onPress={() => onKodGonder(`+90${rakamlar}`)}
        />
        <Pressable accessibilityRole="link" onPress={onHesapOlustur} style={stil.hesap}>
          <Text style={stil.hesapYazi}>
            Hesabın yok mu? <Text style={{ color: Marka.sari, fontFamily: MarkaFont.kalin }}>Hesap oluştur</Text>
          </Text>
        </Pressable>
        <Text style={stil.kosul}>Devam ederek Kullanım Koşulları&apos;nı kabul etmiş olursun.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const stil = StyleSheet.create({
  ekran: { flex: 1, backgroundColor: Marka.siyah },
  kapsayici: { flexGrow: 1, paddingHorizontal: Bosluk.b24 },
  ust: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  geri: { width: 48, height: 48, borderRadius: Kose.k12, backgroundColor: Marka.kanat, alignItems: 'center', justifyContent: 'center' },
  baslik: { fontFamily: 'Anton', fontSize: Yazi.baslik, lineHeight: YaziSatir.baslik, letterSpacing: 0.3, color: Marka.krem, marginTop: Bosluk.b12 },
  alt: { fontFamily: MarkaFont.normal, fontSize: Yazi.vurgu, lineHeight: YaziSatir.vurgu, color: Marka.gri, marginTop: Bosluk.b14 },
  etiket: { fontFamily: MarkaFont.kalin, fontSize: Yazi.govde, color: Marka.gri, marginTop: Bosluk.b28, marginBottom: Bosluk.b8 },
  alan: { height: 56, overflow: 'hidden', borderRadius: Kose.k12, backgroundColor: Marka.kanat, borderWidth: 1.5, borderColor: Marka.ayrac, flexDirection: 'row', alignItems: 'center' },
  onek: { height: '100%', justifyContent: 'center', paddingLeft: Bosluk.b16, paddingRight: Bosluk.b14, borderRightWidth: 1, borderRightColor: Marka.ayrac },
  onekYazi: { fontFamily: MarkaFont.kalin, fontSize: Yazi.vurgu, color: Marka.krem },
  girdi: { flex: 1, minWidth: 0, width: '100%', height: '100%', borderWidth: 0, paddingHorizontal: Bosluk.b14, fontFamily: MarkaFont.kalin, fontSize: Yazi.vurgu, letterSpacing: 0.6, color: Marka.krem },
  ipucu: { flexDirection: 'row', gap: Bosluk.b8, marginTop: Bosluk.b14, alignItems: 'flex-start' },
  ipucuYazi: { flex: 1, fontFamily: MarkaFont.normal, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Marka.gri },
  bosluk: { flex: 1, minHeight: 32 },
  hesap: { height: 48, alignItems: 'center', justifyContent: 'center', marginTop: Bosluk.b8 },
  hesapYazi: { fontFamily: MarkaFont.orta, fontSize: Yazi.govde, color: Marka.gri },
  kosul: { fontFamily: MarkaFont.normal, fontSize: Yazi.kucuk, lineHeight: YaziSatir.kucuk, color: Marka.soluk, textAlign: 'center', marginTop: Bosluk.b4 },
});
