import { StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H1, H2, Screen } from '@/components/drawer/brand-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

const STEPS = [
  ['Organizasyonu oluştur', 'Adını ve amacını yaz: yemek, kahvaltı, misafirlik.'],
  ['Davetlileri seç', 'Takipleştiğin kişilerden seç, linki WhatsApp ile de paylaş.'],
  ['Yanıtları gör', '"Evet, geliyorum" ya da mazeretiyle "Katılamıyorum".'],
  ['Geri sayım başlasın', 'Gelenlerin profilinde sayaç döner, günü gelince hatırlatma gider.'],
];

export default function KimGeliyoScreen() {
  return (
    <Screen header={<AppHeader />}>
      <H1 accent="kim geliyor gör.">Kapıyı aç,</H1>
      <Body lead>
        Buluşma, davet ve ev misafirliklerini tek yerden kur. Kimin geleceğini, kimin gelemeyeceğini anında gör.
      </Body>
      <H2>Nasıl çalışır?</H2>
      {STEPS.map(([title, text], i) => (
        <View key={title} style={styles.step}>
          <View style={styles.num}>
            <Text style={styles.numText}>{i + 1}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepTitle}>{title}</Text>
            <Body style={{ fontSize: Yazi.govde, lineHeight: YaziSatir.govde }}>{text}</Body>
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', gap: Bosluk.b16, paddingVertical: Bosluk.b14 },
  num: { width: 44, height: 44, borderRadius: Kose.k20, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.altBaslik, color: Brand.black },
  stepTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.text, marginBottom: Bosluk.b4 },
});
