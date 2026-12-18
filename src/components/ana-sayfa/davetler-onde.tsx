import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BolumSatiri, BosYazi, ortakStil, SayacKutulari, useHizliYanit } from '@/components/ana-sayfa/ortak';
import { etkinligiAc, etkinlikKumeleri } from '@/components/kimgeliyo/etkinlik-listesi';
import { ReasonBadge } from '@/components/kimgeliyo/icon';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { formatShortDate } from '@/lib/date-utils';
import { myInvite, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';

/** Seçenek 302 "Davetler önde": yanıt bekleyen davetler üstte, altında en yakın buluşma ve geri sayım. */
export function AnaSayfaDavetlerOnde({ events, now, me }: { events: KimGeliyoEvent[]; now: number; me: string | undefined }) {
  const { upcoming, invites } = etkinlikKumeleri(events, me, now);
  const bekleyen = invites.filter((e) => myInvite(e, me)?.rsvp === 'pending');
  const next = upcoming[0];
  const { yanitla, hata, bekleyen: gonderilen } = useHizliYanit();
  return (
    <>
      <BolumSatiri baslik={bekleyen.length ? `Yanıt bekleyen ${bekleyen.length} davet` : 'Davetler'} tumu={false} />
      {bekleyen.length ? null : <BosYazi>Yanıt bekleyen davet yok.</BosYazi>}
      {bekleyen.map((e) => (
        <View key={e.id} style={styles.davet} testID="ana-davet-karti">
          <Pressable onPress={() => etkinligiAc(e)} accessibilityRole="button" style={styles.davetUst}>
            <ReasonBadge reason={e.reason} size={56} />
            <View style={{ flex: 1 }}>
              <Text style={styles.kimden} numberOfLines={1}>
                {e.owner.full_name.split(' ')[0]} seni çağırıyor
              </Text>
              <Text style={styles.davetBaslik} numberOfLines={2}>
                {e.title}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {formatShortDate(e.startsAt)}
                {e.location?.name ? ` · ${e.location.name}` : ''}
              </Text>
            </View>
          </Pressable>
          <View style={styles.dugmeler}>
            <Pressable
              onPress={() => yanitla(e, 'going')}
              disabled={gonderilen === e.id}
              accessibilityRole="button"
              accessibilityLabel={`${e.title}: geliyorum`}
              style={({ pressed }) => [styles.dugme, styles.geliyorum, pressed && { backgroundColor: Brand.yellowDark }]}>
              <Text style={styles.geliyorumYazi} maxFontSizeMultiplier={1.2}>
                Geliyorum
              </Text>
            </Pressable>
            <Pressable
              onPress={() => yanitla(e, 'notGoing')}
              disabled={gonderilen === e.id}
              accessibilityRole="button"
              accessibilityLabel={`${e.title}: gelemem`}
              style={({ pressed }) => [styles.dugme, styles.gelemem, pressed && { opacity: 0.85 }]}>
              <Text style={styles.gelememYazi} maxFontSizeMultiplier={1.2}>
                Gelemem
              </Text>
            </Pressable>
          </View>
        </View>
      ))}
      {hata ? <Text style={ortakStil.hata}>{hata}</Text> : null}

      <BolumSatiri baslik="En yakın buluşma" />
      {next ? (
        <Pressable onPress={() => etkinligiAc(next)} accessibilityRole="button" style={({ pressed }) => [styles.yakin, pressed && { opacity: 0.85 }]}>
          <View style={styles.davetUst}>
            <ReasonBadge reason={next.reason} size={48} />
            <View style={{ flex: 1 }}>
              <Text style={styles.yakinBaslik} numberOfLines={2}>
                {next.title}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {formatShortDate(next.startsAt)}
                {next.location?.name ? ` · ${next.location.name}` : ''}
              </Text>
            </View>
          </View>
          <View style={styles.sayac}>
            <SayacKutulari target={Date.parse(next.startsAt)} now={now} />
          </View>
          <Text style={styles.sayilar} numberOfLines={1}>
            <Text style={{ color: Brand.success }}>{next.counts.going} geliyor</Text> · {next.counts.notGoing} gelmiyor · {next.counts.pending} bekliyor
          </Text>
        </Pressable>
      ) : (
        <BosYazi>Yaklaşan buluşma yok.</BosYazi>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  davet: {
    marginTop: Bosluk.b8,
    padding: Bosluk.b16,
    borderRadius: Kose.k16,
    borderWidth: 1.5,
    borderColor: Brand.yellow,
    backgroundColor: Brand.surface,
  },
  davetUst: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  kimden: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.yellow },
  davetBaslik: { fontFamily: BrandFonts.display, fontSize: Yazi.sayfa, lineHeight: 28, letterSpacing: 0.3, color: Brand.text, marginTop: Bosluk.b2 },
  meta: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b2 },
  dugmeler: { flexDirection: 'row', gap: Bosluk.b8, marginTop: Bosluk.b16 },
  dugme: { flex: 1, height: 56, borderRadius: Kose.k12, alignItems: 'center', justifyContent: 'center' },
  geliyorum: { backgroundColor: Brand.yellow },
  gelemem: { backgroundColor: Brand.surfaceRaised },
  geliyorumYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.black },
  gelememYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  yakin: { padding: Bosluk.b16, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.surface },
  yakinBaslik: { fontFamily: BrandFonts.display, fontSize: Yazi.sayfa, lineHeight: 28, letterSpacing: 0.3, color: Brand.yellow },
  sayac: { marginTop: Bosluk.b16 },
  sayilar: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b12 },
});
