import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BolumSatiri, BosYazi, EtkinlikSatiri, SayacKutulari } from '@/components/ana-sayfa/ortak';
import { etkinligiAc, etkinlikKumeleri } from '@/components/kimgeliyo/etkinlik-listesi';
import { Icon } from '@/components/kimgeliyo/icon';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { formatShortDate } from '@/lib/date-utils';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { sesCal } from '@/lib/ses';

/** Seçenek 300 "Odak kartı": en yakın buluşma tek büyük düz sarı kart, altında "Sıradaki" listesi. */
export function AnaSayfaOdakKarti({ events, now, me }: { events: KimGeliyoEvent[]; now: number; me: string | undefined }) {
  const { upcoming, invites } = etkinlikKumeleri(events, me, now);
  const next = upcoming[0];
  const sonraki = [...upcoming.slice(1), ...invites].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)).slice(0, 4);
  return (
    <>
      {next ? <OdakKart e={next} now={now} /> : <BosKart />}
      <BolumSatiri baslik="Sıradaki" />
      {sonraki.length ? sonraki.map((e) => <EtkinlikSatiri key={e.id} e={e} me={me} />) : <BosYazi>Başka buluşma yok.</BosYazi>}
    </>
  );
}

function OdakKart({ e, now }: { e: KimGeliyoEvent; now: number }) {
  const c = e.counts;
  const kutular: [number, string][] = [
    [c.going, 'geliyor'],
    [c.notGoing, 'gelmiyor'],
    [c.pending, 'bekliyor'],
  ];
  return (
    <Pressable
      onPress={() => etkinligiAc(e)}
      accessibilityRole="button"
      testID="ana-odak-karti"
      style={({ pressed }) => [styles.kart, pressed && { opacity: 0.9 }]}>
      <Text style={styles.etiket} maxFontSizeMultiplier={1.15}>
        EN YAKIN BULUŞMA
      </Text>
      <Text style={styles.baslik} numberOfLines={2}>
        {e.title}
      </Text>
      <View style={styles.metaSatir}>
        <Icon name="clock" size={18} color={Brand.black} />
        <Text style={styles.meta} numberOfLines={1}>
          {formatShortDate(e.startsAt)}
        </Text>
      </View>
      {e.location?.name ? (
        <View style={styles.metaSatir}>
          <Icon name="map-pin" size={18} color={Brand.black} />
          <Text style={styles.meta} numberOfLines={1}>
            {e.location.name}
          </Text>
        </View>
      ) : null}
      <View style={styles.sayac}>
        <SayacKutulari target={Date.parse(e.startsAt)} now={now} />
      </View>
      <View style={styles.yanitlar}>
        {kutular.map(([n, ad]) => (
          <View key={ad} style={styles.yanit}>
            <Text style={styles.yanitSayi} maxFontSizeMultiplier={1}>
              {n}
            </Text>
            <Text style={styles.yanitAd} maxFontSizeMultiplier={1.1}>
              {ad}
            </Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

function BosKart() {
  return (
    <Pressable
      onPress={() => {
        sesCal('etkinlik_olustur');
        router.push('/yeni-etkinlik');
      }}
      accessibilityRole="button"
      testID="ana-yeni-etkinlik"
      style={({ pressed }) => [styles.kart, pressed && { opacity: 0.9 }]}>
      <Text style={styles.etiket}>YAKLAŞAN BULUŞMA YOK</Text>
      <Text style={styles.baslik}>Bir sebep seç, arkadaşlarını çağır.</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kart: { marginTop: Bosluk.b16, padding: Bosluk.b24, borderRadius: Kose.k24, backgroundColor: Brand.yellow },
  etiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1, color: Brand.black },
  baslik: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: 48, letterSpacing: 0.3, color: Brand.black, marginTop: Bosluk.b8 },
  metaSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, marginTop: Bosluk.b8 },
  meta: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.black },
  sayac: { marginTop: Bosluk.b24 },
  yanitlar: { flexDirection: 'row', gap: Bosluk.b8, marginTop: Bosluk.b8 },
  yanit: {
    flex: 1,
    minHeight: 64,
    borderRadius: Kose.k12,
    borderWidth: 2,
    borderColor: Brand.black,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Bosluk.b8,
  },
  yanitSayi: { fontFamily: BrandFonts.display, fontSize: Yazi.sayfa, lineHeight: 28, color: Brand.black },
  yanitAd: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.black },
});
