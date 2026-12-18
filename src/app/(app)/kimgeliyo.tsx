import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H1, Screen } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { Dugme } from '@/components/ui/dugme';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

const STEPS = [
  ['Organizasyonu oluştur', 'Adını ve amacını yaz: yemek, kahvaltı, misafirlik.'],
  ['Davetlileri seç', 'Takipleştiğin kişilerden seç, linki WhatsApp ile de paylaş.'],
  ['Yanıtları gör', '"Evet, geliyorum" ya da "Katılamıyorum", hepsi tek listede.'],
  ['Geri sayım başlasın', 'Günü gelince hatırlatma gider.'],
];

/** KimGeliyo? nedir (tasarım yeni-1 / 18): başlık, kısa tanım, 4 adım, tek sarı düğme. */
export default function KimGeliyoScreen() {
  return (
    <Screen sigdir
      header={<AppHeader />}
      footer={
        <>
          <Dugme etiket="İlk etkinliğini kur" yukseklik={56} ikon={<Icon name="plus" size={20} color={Brand.onAccent} />} onPress={() => router.push('/yeni-etkinlik')} />
          <SiteYazisi />
        </>
      }>
      <H1 accent="kim geliyor gör." sari>
        Kapıyı aç,
      </H1>
      <Body style={styles.lead}>Buluşma, davet ve ev misafirliklerini tek yerden kur. Kimin geleceğini anında gör.</Body>
      <Text style={styles.h2} accessibilityRole="header">
        Nasıl çalışır?
      </Text>
      {STEPS.map(([title, text], i) => (
        <View key={title} style={styles.step}>
          <View style={styles.numCol}>
            <View style={styles.num}>
              <Text style={styles.numText}>{i + 1}</Text>
            </View>
            {i < STEPS.length - 1 ? <View style={styles.dash} /> : null}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepTitle} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.stepText} numberOfLines={2}>
              {text}
            </Text>
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: { fontSize: Yazi.metin + 1, lineHeight: 22, marginTop: Bosluk.b12 },
  h2: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, color: Brand.text, marginTop: Bosluk.b24, marginBottom: Bosluk.b12 },
  step: { flexDirection: 'row', gap: Bosluk.b16, minHeight: 76 },
  numCol: { alignItems: 'center', width: 40 },
  num: { width: 40, height: 40, borderRadius: Kose.k20, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.yellow },
  dash: { flex: 1, width: 0, borderLeftWidth: 1.5, borderStyle: 'dashed', borderColor: Brand.line, marginVertical: Bosluk.b4 },
  stepTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum - 1, color: Brand.text },
  stepText: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, lineHeight: 18, color: Brand.textMuted, marginTop: Bosluk.b4 },
});
