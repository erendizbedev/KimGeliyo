import { router } from 'expo-router';
import { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { Dugme } from '@/components/ui/dugme';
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
    <Screen sigdir
      header={<AppHeader />}
      footer={
        <>
          <Text style={styles.help}>Cevabını bulamadın mı?</Text>
          <Dugme
            testID="sss-bize-yaz"
            etiket="Bize yaz"
            yukseklik={56}
            ikon={<Icon name="message-circle" size={20} color={Brand.onAccent} />}
            onPress={() => router.push('/iletisim')}
          />
          <SiteYazisi />
        </>
      }>
      <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={1.15}>
        Sık sorulan <Text style={{ color: Brand.yellow }}>sorular</Text>
      </Text>
      <View style={styles.card}>
        {FAQ.map(([q, a], i) => {
          const open = openIdx === i;
          return (
            <View key={q} style={i ? styles.item : null}>
              <Pressable
                onPress={() => toggle(i)}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                style={styles.q}>
                <Text style={styles.qText} numberOfLines={2}>
                  {q}
                </Text>
                <View style={open ? styles.ters : null}>
                  <Icon name="chevron-down" size={20} color={open ? Brand.yellow : Brand.textMuted} />
                </View>
              </Pressable>
              {open ? <Text style={styles.a}>{a}</Text> : null}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: 38, letterSpacing: 0.3, color: Brand.text },
  card: { marginTop: Bosluk.b20, backgroundColor: Brand.surface, borderRadius: Kose.k20, paddingHorizontal: Bosluk.b16 },
  item: { borderTopWidth: 1, borderTopColor: Brand.line },
  q: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Bosluk.b12 },
  qText: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, color: Brand.text },
  a: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, lineHeight: 19, color: Brand.textMuted, paddingBottom: Bosluk.b14, marginTop: -Bosluk.b4 },
  ters: { transform: [{ rotate: '180deg' }] },
  help: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, color: Brand.textMuted, textAlign: 'center', marginBottom: Bosluk.b12 },
});
