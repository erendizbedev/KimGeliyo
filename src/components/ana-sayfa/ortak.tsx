import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { etkinligiAc } from '@/components/kimgeliyo/etkinlik-listesi';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { countdownParts, formatShortDate } from '@/lib/date-utils';
import { errorToMessage } from '@/lib/errors';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { myInvite, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { sesCal } from '@/lib/ses';

/** Tasarım 300 dilinin ortak parçaları (ana sayfa, Etkinlikler, yeni etkinlik, menü). Süs, gölge, renk geçişi yok; boşluk 8'in katları. */

/** Bakanın bu etkinlikteki durumu, kısa yazı. */
export function durumYazisi(e: KimGeliyoEvent, me: string | undefined): { yazi: string; vurgu: boolean } {
  if (e.myRole === 'owner') return { yazi: 'Sen düzenliyorsun', vurgu: false };
  const r = myInvite(e, me)?.rsvp;
  if (r === 'going') return { yazi: 'Geliyorsun', vurgu: false };
  if (r === 'notGoing') return { yazi: 'Gelmiyorsun', vurgu: false };
  return { yazi: 'Yanıt bekliyor', vurgu: true };
}

/** Davete hızlı yanıt: Etkinlikler ekranındaki aynı istek ve aynı sesler. */
export function useHizliYanit() {
  const { respond, refreshEvents } = useKimGeliyo();
  const [hata, setHata] = useState('');
  const [bekleyen, setBekleyen] = useState<string | null>(null);
  const yanitla = (e: KimGeliyoEvent, rsvp: 'going' | 'notGoing') => {
    setHata('');
    setBekleyen(e.id);
    respond(e.id, rsvp)
      .then(() => {
        sesCal(rsvp === 'going' ? 'isaret_geliyor' : 'isaret_gelmiyor');
        void refreshEvents();
      })
      .catch((err: unknown) => {
        setHata(errorToMessage(err, 'Kaydedilemedi.'));
        sesCal('hata');
      })
      .finally(() => setBekleyen(null));
  };
  return { yanitla, hata, bekleyen };
}

/** Gün / saat / dakika: siyah kutularda büyük sarı sayılar. */
export function SayacKutulari({ target, now }: { target: number; now: number }) {
  const [g, s, d] = countdownParts(target, now);
  const parca: [string, string][] = [
    [g, 'gün'],
    [s, 'saat'],
    [d, 'dakika'],
  ];
  return (
    <View style={styles.sayac} accessibilityLabel={`Kalan süre ${g} gün ${s} saat ${d} dakika`}>
      {parca.map(([n, ad]) => (
        <View key={ad} style={styles.sayacKutu}>
          <Text style={styles.sayacSayi} maxFontSizeMultiplier={1}>
            {n}
          </Text>
          <Text style={styles.sayacAd} maxFontSizeMultiplier={1.1}>
            {ad}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Bölüm başlığı ve sağda "Tümü" bağlantısı (Etkinlikler sekmesine geçer). */
export function BolumSatiri({ baslik, tumu = true, style }: { baslik: string; tumu?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.bolum, style]}>
      <Text style={styles.bolumYazi} maxFontSizeMultiplier={1.15} accessibilityRole="header">
        {baslik}
      </Text>
      {tumu ? (
        <Pressable onPress={() => router.navigate('/etkinlikler')} accessibilityRole="button" hitSlop={12} style={styles.tumu}>
          <Text style={styles.tumuYazi} maxFontSizeMultiplier={1.15}>
            Tümü
          </Text>
          <Icon name="chevron-right" size={18} color={Brand.yellow} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Liste satırı: ikon, başlık, tarih · yer, durum. */
export function EtkinlikSatiri({ e, me }: { e: KimGeliyoEvent; me: string | undefined }) {
  const d = durumYazisi(e, me);
  return (
    <Pressable
      onPress={() => etkinligiAc(e)}
      accessibilityRole="button"
      accessibilityLabel={`${e.title}, ${formatShortDate(e.startsAt)}`}
      style={({ pressed }) => [styles.satir, pressed && { opacity: 0.85 }]}>
      <ReasonBadge reason={e.reason} size={48} />
      <View style={{ flex: 1 }}>
        <Text style={styles.satirBaslik} numberOfLines={1}>
          {e.title}
        </Text>
        <Text style={styles.satirMeta} numberOfLines={2}>
          {formatShortDate(e.startsAt)}
          {e.location?.name ? ` · ${e.location.name}` : ''}
        </Text>
        <Text style={[styles.satirDurum, d.vurgu && { color: Brand.yellow }]} numberOfLines={1}>
          {d.yazi}
        </Text>
      </View>
      <Icon name="chevron-right" size={20} color={Brand.textMuted} />
    </Pressable>
  );
}

/** Tek büyük düz sarı odak kartı: küçük etiket, Anton başlık, altında bilgi. Dokununca `onPress`. */
export function OdakKart({
  etiket,
  baslik,
  children,
  onPress,
  testID,
  accessibilityLabel,
  style,
}: {
  etiket: string;
  baslik: string;
  children?: ReactNode;
  onPress?: () => void;
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={({ pressed }) => [styles.odak, style, pressed && { opacity: 0.9 }]}>
      <Text style={styles.odakEtiket} maxFontSizeMultiplier={1.15} numberOfLines={1}>
        {etiket}
      </Text>
      <Text style={styles.odakBaslik} numberOfLines={2}>
        {baslik}
      </Text>
      {children}
    </Pressable>
  );
}

/** Sarı kartın içindeki siyah çerçeveli bilgi kutuları: büyük değer, altında kısa ad. */
export function OdakKutulari({ kutular }: { kutular: readonly (readonly [string | number, string])[] }) {
  return (
    <View style={styles.kutular}>
      {kutular.map(([deger, ad]) => (
        <View key={ad} style={styles.kutu}>
          <Text style={styles.kutuDeger} maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {deger}
          </Text>
          <Text style={styles.kutuAd} maxFontSizeMultiplier={1.1} numberOfLines={1}>
            {ad}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** En yakın buluşmanın odak kartı: tarih, yer, geri sayım ve geliyor / gelmiyor / bekliyor. */
export function EtkinlikOdakKarti({ e, now, etiket = 'EN YAKIN BULUŞMA', testID = 'ana-odak-karti' }: { e: KimGeliyoEvent; now: number; etiket?: string; testID?: string }) {
  const c = e.counts;
  return (
    <OdakKart etiket={etiket} baslik={e.title} onPress={() => etkinligiAc(e)} testID={testID}>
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
      <View style={styles.sayacAlan}>
        <SayacKutulari target={Date.parse(e.startsAt)} now={now} />
      </View>
      <OdakKutulari
        kutular={[
          [c.going, 'geliyor'],
          [c.notGoing, 'gelmiyor'],
          [c.pending, 'bekliyor'],
        ]}
      />
    </OdakKart>
  );
}

/** Yaklaşan buluşma yokken: sarı kart yeni etkinlik oluşturur (zil sesiyle). */
export function YeniBulusmaKarti({ testID = 'ana-yeni-etkinlik' }: { testID?: string }) {
  return (
    <OdakKart
      etiket="YAKLAŞAN BULUŞMA YOK"
      baslik="Bir sebep seç, arkadaşlarını çağır."
      testID={testID}
      onPress={() => {
        sesCal('etkinlik_olustur');
        router.push('/yeni-etkinlik');
      }}
    />
  );
}

/** 300 satır kartı: solda ikon, başlık, alt yazı; sağda ok ya da verilen öğe. */
export function SatirKarti({
  sol,
  baslik,
  alt,
  sag,
  children,
  onPress,
  testID,
  accessibilityLabel,
  accessibilityRole = 'button',
  secili,
}: {
  sol?: ReactNode;
  baslik: string;
  alt?: ReactNode;
  sag?: ReactNode;
  children?: ReactNode;
  onPress?: () => void;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'menuitem';
  secili?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={secili === undefined ? undefined : { selected: secili }}
      testID={testID}
      style={({ pressed }) => [styles.satir, secili && styles.satirSecili, pressed && { opacity: 0.85 }]}>
      {sol}
      <View style={{ flex: 1 }}>
        <Text style={styles.satirBaslik} numberOfLines={1}>
          {baslik}
        </Text>
        {typeof alt === 'string' ? (
          <Text style={styles.satirMeta} numberOfLines={2}>
            {alt}
          </Text>
        ) : (
          alt
        )}
        {children}
      </View>
      {sag === undefined ? <Icon name="chevron-right" size={20} color={Brand.textMuted} /> : sag}
    </Pressable>
  );
}

/** Satır kartının solundaki kare ikon kutusu (48). */
export function SatirIkonu({ children }: { children: ReactNode }) {
  return <View style={styles.satirIkon}>{children}</View>;
}

export function BosYazi({ children }: { children: string }) {
  return <Text style={styles.bos}>{children}</Text>;
}

export const ortakStil = StyleSheet.create({
  merhaba: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: YaziSatir.baslik, letterSpacing: 0.3, color: Brand.text },
  hata: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.danger, marginTop: Bosluk.b8 },
});

const styles = StyleSheet.create({
  sayac: { flexDirection: 'row', gap: Bosluk.b8 },
  sayacKutu: {
    flex: 1,
    minHeight: 72,
    borderRadius: Kose.k12,
    backgroundColor: Brand.black,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Bosluk.b8,
  },
  sayacSayi: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: YaziSatir.baslik, color: Brand.yellow },
  sayacAd: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.text },
  bolum: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Bosluk.b32, marginBottom: Bosluk.b8 },
  bolumYazi: { fontFamily: BrandFonts.display, fontSize: Yazi.altBaslik, lineHeight: YaziSatir.altBaslik, letterSpacing: 0.3, color: Brand.text },
  tumu: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b4, minHeight: 44 },
  tumuYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.yellow },
  satir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b12,
    padding: Bosluk.b12,
    marginTop: Bosluk.b8,
    borderRadius: Kose.k16,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  satirBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.text },
  satirMeta: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textMuted, marginTop: Bosluk.b2 },
  satirDurum: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: Bosluk.b2 },
  satirSecili: { borderColor: Brand.yellow },
  satirIkon: { width: 48, height: 48, borderRadius: Kose.k12, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  odak: { marginTop: Bosluk.b16, padding: Bosluk.b24, borderRadius: Kose.k24, backgroundColor: Brand.yellow },
  odakEtiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1, color: Brand.black },
  odakBaslik: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: YaziSatir.dev, letterSpacing: 0.3, color: Brand.black, marginTop: Bosluk.b8 },
  metaSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, marginTop: Bosluk.b8 },
  meta: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.vurgu, color: Brand.black },
  sayacAlan: { marginTop: Bosluk.b24 },
  kutular: { flexDirection: 'row', gap: Bosluk.b8, marginTop: Bosluk.b8 },
  kutu: {
    flex: 1,
    minHeight: 64,
    borderRadius: Kose.k12,
    borderWidth: 2,
    borderColor: Brand.black,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Bosluk.b8,
    paddingHorizontal: Bosluk.b4,
  },
  kutuDeger: { fontFamily: BrandFonts.display, fontSize: Yazi.altBaslik, lineHeight: YaziSatir.altBaslik, color: Brand.black },
  kutuAd: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.black },
  bos: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textMuted, marginTop: Bosluk.b8 },
});
