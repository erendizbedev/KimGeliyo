import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BolumSatiri, BosYazi, durumYazisi, EtkinlikSatiri } from '@/components/ana-sayfa/ortak';
import { etkinligiAc } from '@/components/kimgeliyo/etkinlik-listesi';
import { Icon, ReasonBadge, REASON_TONES } from '@/components/kimgeliyo/icon';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { MONTHS_TR, WEEKDAYS_TR } from '@/lib/date-utils';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { haftaBasi, haftaGunleri } from '@/lib/zaman-secici';

const GUN_ADI = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const anahtar = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const iki = (n: number) => String(n).padStart(2, '0');

/** Seçenek 301 "Senin haftan": 7 günlük şerit (bugün sarı), seçili günün buluşmaları büyük satırlarla, altında "Sonra". */
export function AnaSayfaSeninHaftan({ events, now, me }: { events: KimGeliyoEvent[]; now: number; me: string | undefined }) {
  const bugun = new Date(now);
  const gunler = haftaGunleri(haftaBasi(bugun));
  const bugunK = anahtar(bugun);
  const [secili, setSecili] = useState(bugunK);
  // Kapanmış (geçmiş) buluşmalar şeritte ve listede yok.
  const acik = events.filter((e) => !e.closedAt).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const gunun = new Map<string, KimGeliyoEvent[]>();
  for (const e of acik) {
    const k = anahtar(new Date(e.startsAt));
    gunun.set(k, [...(gunun.get(k) ?? []), e]);
  }
  const seciliGun = gunler.find((g) => anahtar(g) === secili) ?? bugun;
  const seciliListe = gunun.get(secili) ?? [];
  const gunSonu = new Date(seciliGun.getFullYear(), seciliGun.getMonth(), seciliGun.getDate() + 1).getTime();
  const sonra = acik.filter((e) => Date.parse(e.startsAt) >= Math.max(gunSonu, now)).slice(0, 4);
  const gi = (seciliGun.getDay() + 6) % 7;
  const gunBasligi = `${secili === bugunK ? 'Bugün' : GUN_ADI[gi]} · ${seciliGun.getDate()} ${MONTHS_TR[seciliGun.getMonth()]}`;

  return (
    <>
      <View style={styles.serit} accessibilityLabel="Bu hafta">
        {gunler.map((g, i) => {
          const k = anahtar(g);
          const bu = k === bugunK;
          const sec = k === secili;
          const liste = gunun.get(k);
          const nokta = liste ? (REASON_TONES[liste[0]!.reason]?.fg ?? Brand.yellow) : undefined;
          return (
            <Pressable
              key={k}
              onPress={() => setSecili(k)}
              accessibilityRole="button"
              accessibilityState={{ selected: sec }}
              accessibilityLabel={`${GUN_ADI[i]} ${g.getDate()}${liste ? `, ${liste.length} buluşma` : ''}`}
              style={[styles.gun, bu && styles.gunBugun, sec && !bu && styles.gunSecili]}>
              <Text style={[styles.gunAd, bu && { color: Brand.black }]} maxFontSizeMultiplier={1.1}>
                {WEEKDAYS_TR[i]}
              </Text>
              <Text style={[styles.gunNo, bu && { color: Brand.black }]} maxFontSizeMultiplier={1.1}>
                {g.getDate()}
              </Text>
              <View style={[styles.nokta, { backgroundColor: nokta ? (bu ? Brand.black : nokta) : 'transparent' }]} />
            </Pressable>
          );
        })}
      </View>

      <BolumSatiri baslik={gunBasligi} tumu={false} />
      {seciliListe.length ? (
        seciliListe.map((e) => <BuyukSatir key={e.id} e={e} me={me} />)
      ) : (
        <BosYazi>Bu gün boş. Bir buluşma kurmak için ortadaki zile dokun.</BosYazi>
      )}

      <BolumSatiri baslik="Sonra" />
      {sonra.length ? sonra.map((e) => <EtkinlikSatiri key={e.id} e={e} me={me} />) : <BosYazi>Başka buluşma yok.</BosYazi>}
    </>
  );
}

/** Seçili günün büyük satırı: solda saat, sağda başlık, yer ve durum. */
function BuyukSatir({ e, me }: { e: KimGeliyoEvent; me: string | undefined }) {
  const d = new Date(e.startsAt);
  const durum = durumYazisi(e, me);
  return (
    <Pressable
      onPress={() => etkinligiAc(e)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.buyuk, pressed && { opacity: 0.85 }]}>
      <View style={styles.saatKutu}>
        <Text style={styles.saat} maxFontSizeMultiplier={1}>
          {iki(d.getHours())}:{iki(d.getMinutes())}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.buyukBaslik} numberOfLines={2}>
          {e.title}
        </Text>
        {e.location?.name ? (
          <View style={styles.yer}>
            <Icon name="map-pin" size={16} color={Brand.textMuted} />
            <Text style={styles.yerYazi} numberOfLines={1}>
              {e.location.name}
            </Text>
          </View>
        ) : null}
        <Text style={[styles.durum, durum.vurgu && { color: Brand.yellow }]} numberOfLines={1}>
          {durum.yazi} · {e.counts.going} geliyor
        </Text>
      </View>
      <ReasonBadge reason={e.reason} size={48} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  serit: { flexDirection: 'row', gap: Bosluk.b6, marginTop: Bosluk.b16 },
  gun: {
    flex: 1,
    height: 72,
    borderRadius: Kose.k12,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b2,
  },
  gunBugun: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  gunSecili: { borderColor: Brand.yellow, borderWidth: 2 },
  gunAd: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.textMuted },
  gunNo: { fontFamily: BrandFonts.display, fontSize: Yazi.bolum, lineHeight: 24, color: Brand.text },
  nokta: { width: 6, height: 6, borderRadius: Kose.k4 },
  buyuk: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b16,
    padding: Bosluk.b16,
    marginTop: Bosluk.b8,
    borderRadius: Kose.k16,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  saatKutu: { width: 80, paddingVertical: Bosluk.b12, borderRadius: Kose.k12, backgroundColor: Brand.black, alignItems: 'center' },
  saat: { fontFamily: BrandFonts.display, fontSize: Yazi.sayfa, lineHeight: 28, color: Brand.yellow },
  buyukBaslik: { fontFamily: BrandFonts.display, fontSize: Yazi.sayfa, lineHeight: 28, letterSpacing: 0.3, color: Brand.text },
  yer: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b4, marginTop: Bosluk.b4 },
  yerYazi: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  durum: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: Bosluk.b4 },
});
