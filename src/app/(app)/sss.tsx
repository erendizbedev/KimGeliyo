import { router } from 'expo-router';
import { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { DugmeIkonu, TonluIkonKutu } from '@/components/drawer/sevdigim-ikon';
import { Icon } from '@/components/kimgeliyo/icon';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { CizgiDugme, SayfaBasligi } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

const FAQ: [string, string][] = [
  [
    'Davet linki nasıl çalışır?',
    'Davet senin adınla gelir. Kişi linke dokunur, "Evet, geliyorum" ya da "Katılamıyorum" seçer. Uygulaması olmayan da yanıt verebilir.',
  ],
  ['Katılamıyorsam ne olur?', '"Katılamıyorum" seçip kısa bir mazeret yazabilirsin. Organizatör yanıtını görür.'],
  ['Hatırlatma ne zaman gider?', 'Buluşmadan önce, organizatörün belirlediği saatte gelecek kişilere onun mesajı gönderilir.'],
  ['Geri sayım nerede görünür?', '"Evet, geliyorum" dediğin buluşmanın sayacı profil duvarında ve ana sayfada görünür.'],
  ['Sosyal Puanı kimler görür?', 'Puanın profilinde görünür. Seni davet eden kişiler de görebilir.'],
  ['Geçmiş buluşmalarım nerede?', 'Profilindeki zaman akışında, katılım durumlarıyla birlikte tutulur.'],
];

export default function SssScreen() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const toggle = (i: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenIdx(openIdx === i ? null : i);
  };

  return (
    <Screen header={<AppHeader />}>
      <SayfaBasligi baslik="S.S.S." alt="Sık sorulan sorular" />
      <View style={styles.liste}>
        {FAQ.map(([q, a], i) => {
          const open = openIdx === i;
          return (
            <View key={q} style={[styles.card, open && styles.cardAcik]}>
              <Pressable onPress={() => toggle(i)} accessibilityRole="button" accessibilityLabel={q} accessibilityHint={open ? 'Cevabı gizler' : 'Cevabı gösterir'} accessibilityState={{ expanded: open }} style={styles.q}>
                <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                  <TonluIkonKutu ad="soru" ton={open ? 'lavanta' : 'mavi'} boyut={40} />
                </View>
                <Text style={styles.qText} numberOfLines={2}>
                  {q}
                </Text>
                <View style={open ? styles.ters : null}>
                  <Icon name="chevron-down" size={22} color={open ? Brand.lavanta : Brand.text} />
                </View>
              </Pressable>
              {open ? <Text style={styles.a}>{a}</Text> : null}
            </View>
          );
        })}
      </View>
      <Text style={styles.help}>Cevabını bulamadın mı?</Text>
      <CizgiDugme testID="sss-bize-yaz" etiket="Bize yaz" ikon={<DugmeIkonu ad="message-circle" renk={Brand.nane} />} onPress={() => router.push('/iletisim')} />
      <SiteYazisi />
    </Screen>
  );
}

const styles = StyleSheet.create({
  liste: { gap: Bosluk.b10 },
  card: { backgroundColor: Brand.surface, borderRadius: Kose.k20, borderWidth: 1, borderColor: Brand.line, paddingHorizontal: Bosluk.b14 },
  cardAcik: { borderColor: Brand.lavanta },
  q: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, paddingVertical: Bosluk.b8 },
  qText: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart + 1, color: Brand.text },
  a: { fontFamily: BrandFonts.body, fontSize: Yazi.kart - 1, lineHeight: 22, color: Brand.textMuted, paddingBottom: Bosluk.b16, paddingLeft: 52 },
  ters: { transform: [{ rotate: '180deg' }] },
  help: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.textMuted, textAlign: 'center', marginTop: Bosluk.b24, marginBottom: Bosluk.b12 },
});
