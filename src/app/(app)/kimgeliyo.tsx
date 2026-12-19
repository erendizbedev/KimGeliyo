import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { DugmeIkonu } from '@/components/drawer/sevdigim-ikon';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { BolumBasligi, GradyanDugme, GradyanYazi, Kart, SayfaBasligi } from '@/components/sevdigim';
import { Brand, BrandFonts, PASTEL_TON, type PastelTon } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';

const STEPS = [
  ['Organizasyonu oluştur', 'Adını ve amacını yaz: yemek, kahvaltı, misafirlik.'],
  ['Davetlileri seç', 'Takipleştiğin kişilerden seç, linki WhatsApp ile de paylaş.'],
  ['Yanıtları gör', '"Evet, geliyorum" ya da "Katılamıyorum", hepsi tek listede.'],
  ['Geri sayım başlasın', 'Günü gelince hatırlatma gider.'],
];

const TONLAR: PastelTon[] = ['lavanta', 'seftali', 'nane', 'pembe'];

/** KimGeliyo? nedir (Sevdiğim Tasarım dili): Inter başlık, gradyan slogan, adım kartları, gradyan düğme. */
export default function KimGeliyoScreen() {
  return (
    <Screen header={<AppHeader />}>
      <SayfaBasligi baslik="KimGeliyo? nedir" />
      <GradyanYazi boyut={Yazi.sayfa + 2}>Kim geliyor, hemen gör.</GradyanYazi>
      <Text style={styles.lead}>Buluşma, davet ve ev misafirliklerini tek yerden kur. Kimin geleceğini anında gör.</Text>
      <BolumBasligi baslik="Nasıl çalışır?" />
      <View style={styles.liste}>
        {STEPS.map(([title, text], i) => {
          const t = PASTEL_TON[TONLAR[i % TONLAR.length]];
          return (
            <Kart key={title} dolgu={Bosluk.b14}>
              <View style={styles.step}>
                <View style={[styles.num, { backgroundColor: t.zemin }]}>
                  <Text style={[styles.numText, { color: t.renk }]}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.stepTitle}>{title}</Text>
                  <Text style={styles.stepText}>{text}</Text>
                </View>
              </View>
            </Kart>
          );
        })}
      </View>
      <GradyanDugme style={{ marginTop: Bosluk.b24 }} etiket="İlk etkinliğini kur" ikon={<DugmeIkonu ad="plus" />} onPress={() => router.push('/yeni-etkinlik')} />
      <SiteYazisi />
    </Screen>
  );
}

const styles = StyleSheet.create({
  lead: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 24, color: Brand.textMuted, marginTop: Bosluk.b10 },
  liste: { gap: Bosluk.b10 },
  step: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  num: { width: 48, height: 48, borderRadius: Kose.k16, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfa },
  stepTitle: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.text },
  stepText: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, lineHeight: 21, color: Brand.textMuted, marginTop: Bosluk.b4 },
});
