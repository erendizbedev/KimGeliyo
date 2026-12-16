import { Image } from 'expo-image';
import { useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H1, Screen } from '@/components/drawer/brand-ui';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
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
  [
    'Puan ve rozetler ne işe yarar?',
    'Söz vermek ve tutmak burada görünür olur. "Evet, geliyorum" deyip gelen puan ve rozet kazanır; kimse kötülenmez, sözünü tutan öne çıkar.',
  ],
  ['Neden bilgi kirliliği yok?', "KimGeliyo?'da akış ya da kaydırma yok. Sadece listen, etkinliklerin ve kimin geldiği var."],
];

export default function SssScreen() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const toggle = (i: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpenIdx(openIdx === i ? null : i);
  };

  return (
    <Screen header={<AppHeader />}>
      <H1 accent="sorular">Sık sorulan</H1>
      <View style={{ marginTop: Bosluk.b14 }}>
        {FAQ.map(([q, a], i) => {
          const open = openIdx === i;
          return (
            <View key={q} style={styles.item}>
              <Pressable
                onPress={() => toggle(i)}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                style={styles.q}>
                <Text style={styles.qText}>{q}</Text>
                <Image
                  source={require('@/assets/images/menu-icons/down.png')}
                  style={{ width: 24, height: 24, transform: [{ rotate: open ? '180deg' : '0deg' }] }}
                  tintColor={Brand.yellow}
                />
              </Pressable>
              {open ? <Body style={{ paddingBottom: Bosluk.b18 }}>{a}</Body> : null}
            </View>
          );
        })}
      </View>
      <View style={styles.help}>
        <Body style={{ fontSize: Yazi.metin }}>Cevabını bulamadın mı?</Body>
        <Pressable accessibilityRole="button" style={styles.ghost}>
          <Text style={styles.ghostText}>Bize yaz</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { borderBottomWidth: 1, borderBottomColor: Brand.line },
  q: { minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Bosluk.b12 },
  qText: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  help: { marginTop: Bosluk.b22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ghost: {
    minHeight: TOUCH_MIN + 4,
    paddingHorizontal: Bosluk.b18,
    borderRadius: Kose.k12,
    borderWidth: 2,
    borderColor: Brand.line,
    justifyContent: 'center',
  },
  ghostText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
});
