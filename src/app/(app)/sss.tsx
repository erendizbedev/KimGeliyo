import { router } from 'expo-router';
import { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { DugmeIkonu, TonluIkonKutu } from '@/components/drawer/sevdigim-ikon';
import { CizgiDugme, OkIsareti, SayfaBasligi } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

const FAQ: [string, string][] = [
  [
    'Davet linki nasıl çalışır?',
    'Davet senin adınla gider. Davet ettiğin kişi linke dokununca etkinlik uygulamada açılır, yanıtını orada verir. Uygulaması yoksa link onu indirme sayfasına götürür.',
  ],
  ['Katılamıyorsam ne olur?', '"Katılamıyorum" seçip kısa bir mazeret yazabilirsin. Düzenleyen yanıtını görür.'],
  ['Hatırlatma ne zaman gider?', 'Bildirim izni verdiysen, oluşturduğun etkinliğe 1 gün, 1 saat ve 10 dakika kala, bir de başlayınca telefonuna gelir. Katılacağın etkinliklerin geri sayımını ana sayfada görürsün.'],
  ['Geri sayım nerede görünür?', '"Evet, geliyorum" dediğin etkinliğin sayacı ana sayfada ve profilinde görünür.'],
  ['Sosyal puanı kimler görür?', 'Puanın profilinde görünür. Seni davet eden kişiler de görebilir.'],
  ['Geçmiş etkinliklerim nerede?', 'Profilindeki zaman akışında, katılım durumlarıyla birlikte tutulur.'],
];

export default function SssScreen() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const toggle = (i: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenIdx(openIdx === i ? null : i);
  };

  return (
    <Screen header={<AppHeader />}>
      <SayfaBasligi baslik="Sık sorulanlar" />
      <View style={styles.liste}>
        {FAQ.map(([q, a], i) => {
          const open = openIdx === i;
          return (
            <View key={q} style={[styles.card, open && styles.cardAcik]}>
              <Pressable onPress={() => toggle(i)} accessibilityRole="button" accessibilityLabel={q} accessibilityHint={open ? 'Cevabı gizler' : 'Cevabı gösterir'} accessibilityState={{ expanded: open }} style={styles.q}>
                <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                  <TonluIkonKutu ad="soru" ton={open ? 'lavanta' : 'mavi'} boyut={40} />
                </View>
                <Text style={styles.qText}>
                  {q}
                </Text>
                <OkIsareti yon={open ? 'yukari' : 'asagi'} renk={open ? Brand.lavanta : undefined} />
              </Pressable>
              {open ? <Text style={styles.a}>{a}</Text> : null}
            </View>
          );
        })}
      </View>
      <Text style={styles.help}>Cevabını bulamadın mı?</Text>
      <CizgiDugme testID="sss-bize-yaz" yukseklik={52} etiket="Bize yaz" ikon={<DugmeIkonu ad="message-circle" renk={Brand.nane} />} onPress={() => router.push('/iletisim')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  liste: { gap: Bosluk.b10 },
  card: { backgroundColor: Brand.surface, borderRadius: Kose.k24, borderWidth: 1, borderColor: Brand.line, paddingHorizontal: Bosluk.b14 },
  cardAcik: { borderColor: Brand.lavanta },
  q: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, paddingVertical: Bosluk.b8 },
  qText: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, lineHeight: 22, color: Brand.text },
  a: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 21, color: Brand.textMuted, paddingBottom: Bosluk.b16, paddingLeft: 52 },
  help: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, textAlign: 'center', marginTop: Bosluk.b18, marginBottom: Bosluk.b10 },
});
