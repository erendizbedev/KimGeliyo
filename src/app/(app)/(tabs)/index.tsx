import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Circle } from 'react-native-svg';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { BildirimIzniKarti } from '@/components/kimgeliyo/bildirim-izni-karti';
import { Icon } from '@/components/kimgeliyo/icon';
import { etkinligiAc as open, etkinlikDurumu, etkinlikKumeleri } from '@/components/kimgeliyo/etkinlik-listesi';
import { AnaSayfaIskelet } from '@/components/kimgeliyo/iskelet-kart';
import { LoadError } from '@/components/kimgeliyo/load-error';
import {
  AvatarDizisi,
  BolumBasligi,
  CizgiDugme,
  EtkinlikIkonu,
  GradyanDugme,
  GradyanKenarKart,
  GradyanYazi,
  Hap,
  HarfAvatar,
  IkonKutu,
  Kart,
  pastelDuraklar,
  SayfaBasligi,
  useSvgId,
} from '@/components/sevdigim';
import { sesCal } from '@/lib/ses';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { gecenSure } from '@/lib/etkinlik-gruplari';
import { formatShortDate } from '@/lib/date-utils';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { myInvite, needsParola, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { haftaBasi } from '@/lib/zaman-secici';
import { Bosluk, Kose } from '@/constants/olcu';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';

const GUN_MS = 86400e3;
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const iki = (n: number) => String(n).padStart(2, '0');

/** "Cumartesi · 10:00" (bir hafta içinde gün adı, sonra "24 Ara · 10:00"). */
function gunSaat(iso: string, now: number): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const saat = `${iki(d.getHours())}:${iki(d.getMinutes())}`;
  const gun = d.getTime() - now < 6 * GUN_MS ? GUNLER[d.getDay()] : formatShortDate(iso).split(' · ')[0].split(' ').slice(1).join(' ');
  return `${gun} · ${saat}`;
}

/** Geri sayım (Tasarım 45): "2 gün 4 saat", 1 günden az "4 saat 12 dk", 1 saatten az "12 dk". */
function geriSayim(target: number, now: number): string {
  const ms = Math.max(0, target - now);
  const g = Math.floor(ms / GUN_MS);
  const h = Math.floor((ms % GUN_MS) / 3600e3);
  const m = Math.floor((ms % 3600e3) / 60e3);
  if (g) return `${g} gün ${h} saat`;
  if (h) return `${h} saat ${m} dk`;
  return `${m} dk`;
}

/**
 * Ana sayfa (Sevdiğim Tasarım 45): "Merhaba ad", bu haftaki davet sayısı, gradyan kenarlı "Yaklaşan etkinlik" kartı
 * (3D ikon, geri sayım, gelenler) ve "Diğer davetler" listesi. Canlı/parola kartları en üstte.
 */
export default function HomeScreen() {
  const now = useNow();
  const { profile, session } = useAuth();
  const { events, eventsStatus, eventsError, refreshEvents, respond } = useKimGeliyo();
  const { refreshNotifications } = useFollow();
  const [rsvpErr, setRsvpErr] = useState('');
  // Ana ekran her açıldığında etkinlikler ve bildirim rozeti sunucudan tazelenir (arka planda sorgu yok).
  useFocusEffect(
    useCallback(() => {
      refreshNotifications();
      void refreshEvents();
    }, [refreshNotifications, refreshEvents]),
  );
  const firstName = (profile?.full_name || profile?.username || '').split(' ')[0];
  const me = session?.userId;
  const { upcoming, invites, live: toClose } = etkinlikKumeleri(events, me, now);
  // Davetli olduğum, başlamış ve parolası olan etkinlik: parolayı girmem bekleniyor.
  const parolaBekleyen = events.filter((e) => needsParola(e, now));
  const gelecek = [...upcoming, ...invites].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const odak = gelecek[0];
  const digerleri = gelecek.slice(1, 4);
  const pzt = haftaBasi(new Date(now)).getTime();
  const buHaftaDavet = invites.filter((e) => {
    const t = Date.parse(e.startsAt);
    return t >= pzt && t < pzt + 7 * GUN_MS;
  }).length;
  const altYazi = eventsStatus !== 'ready' ? ' ' : buHaftaDavet ? `Bu hafta ${buHaftaDavet} davetin var` : 'Bu hafta yeni davetin yok';

  /** Davete hızlı yanıt: Etkinlikler ekranındaki aynı istek ve aynı sesler. */
  const yanitla = (e: KimGeliyoEvent, rsvp: 'going' | 'notGoing') => {
    setRsvpErr('');
    respond(e.id, rsvp)
      .then(() => {
        sesCal(rsvp === 'going' ? 'isaret_geliyor' : 'isaret_gelmiyor');
        void refreshEvents();
      })
      .catch((err: unknown) => {
        setRsvpErr(errorToMessage(err, 'Kaydedilemedi.'));
        sesCal('hata');
      });
  };

  const adSoyad = profile?.full_name || profile?.username || '?';
  return (
    <Screen
      onRefresh={refreshEvents}
      header={
        <AppHeader
          back={false}
          right={
            <Pressable testID="ana-profil" onPress={() => router.navigate('/profil')} accessibilityRole="button" accessibilityLabel="Profil" hitSlop={4} style={styles.profilDugme}>
              <HarfAvatar ad={adSoyad} boyut={48} halka />
            </Pressable>
          }
        />
      }>
      <SayfaBasligi baslik={firstName ? `Merhaba ${firstName}` : 'Merhaba'} alt={altYazi} />

      {eventsStatus === 'error' ? <LoadError message={eventsError ?? ''} onRetry={refreshEvents} testID="ana-sayfa-hata" /> : null}

      {eventsStatus !== 'ready' ? null : (
        <View style={styles.akis}>
          <BildirimIzniKarti events={events} />

          {toClose.map((e) => (
            <CanliKart key={e.id} e={e} now={now} metin="Kim geldi? Katılımı işaretle, etkinliği kapat." dugme="Yoklamayı başlat" ikon="bell-ring" />
          ))}
          {parolaBekleyen.map((e) => (
            <CanliKart key={`parola-${e.id}`} testID="parola-gir-karti" e={e} now={now} metin="Etkinlik başladı. Düzenleyenin verdiği parolayı gir." dugme="Parolayı gir" ikon="lock" />
          ))}

          {odak ? (
            <OdakKarti e={odak} me={me} now={now} onYanit={(r) => yanitla(odak, r)} />
          ) : (
            <Kart
              testID="ana-yeni-etkinlik"
              etiket="Yeni etkinlik oluştur"
              onPress={() => {
                sesCal('etkinlik_olustur');
                router.push('/yeni-etkinlik');
              }}>
              <View style={styles.bosSatir}>
                <IkonKutu ikon="plus" ton="lavanta" boyut={56} />
                <View style={styles.esnek}>
                  <Text style={styles.satirBaslik}>Yaklaşan etkinlik yok</Text>
                  <Text style={styles.satirAlt}>Bir sebep seç, arkadaşlarını çağır.</Text>
                </View>
              </View>
            </Kart>
          )}
          {rsvpErr ? <Text style={styles.hata}>{rsvpErr}</Text> : null}

          {digerleri.length ? (
            <View style={styles.bolum}>
              <BolumBasligi baslik="Diğer davetler" onTumu={() => router.navigate('/etkinlikler')} testID="ana-tum-etkinlikler" />
              <View style={styles.liste}>
                {digerleri.map((e) => (
                  <DigerSatir key={e.id} e={e} me={me} now={now} />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      )}
      {eventsStatus === 'loading' ? <AnaSayfaIskelet /> : null}
    </Screen>
  );
}

/** "Diğer davetler" satırı (Tasarım 45): 3D ikon, başlık, "Gün · saat · durum", sağda ok. */
function DigerSatir({ e, me, now }: { e: KimGeliyoEvent; me: string | undefined; now: number }) {
  const durum = etkinlikDurumu(e, me);
  const alt = [gunSaat(e.startsAt, now), durum.t === 'Geliyorum' ? 'Geliyorsun' : durum.t].join(' · ');
  return (
    <Kart testID={`ana-siradaki-${e.id}`} etiket={`${e.title}, ${alt}`} onPress={() => open(e)} dolgu={Bosluk.b14}>
      <View style={styles.satir}>
        <EtkinlikIkonu reason={e.reason} boyut={56} />
        <View style={styles.esnek}>
          <Text style={styles.satirBaslik} numberOfLines={1} maxFontSizeMultiplier={1.25}>
            {e.title}
          </Text>
          <Text style={styles.satirAlt} numberOfLines={1} maxFontSizeMultiplier={1.25}>
            {alt}
          </Text>
        </View>
        <Icon name="chevron-right" size={22} color={Brand.text} strokeWidth={2.4} />
      </View>
    </Kart>
  );
}

/** Yaklaşan etkinlik kartı (Tasarım 45): gradyan kenar, nane hap, 3D ikon, başlık, gün · saat · yer, geri sayım, gelenler ve ok. */
function OdakKarti({ e, me, now, onYanit }: { e: KimGeliyoEvent; me: string | undefined; now: number; onYanit: (r: 'going' | 'notGoing') => void }) {
  const davet = e.myRole === 'invitee' && myInvite(e, me)?.rsvp !== 'going';
  const sahip = (e.owner.full_name || e.owner.username || '').split(' ')[0];
  const going = e.invitees.filter((p) => p.rsvp === 'going');
  const adlar = going.map((p) => p.full_name || p.username || '?');
  const meta = [gunSaat(e.startsAt, now), e.location?.name].filter(Boolean).join(' · ');
  return (
    <GradyanKenarKart testID="ana-odak-karti" dolgu={Bosluk.b20}>
      <Pressable onPress={() => open(e)} accessibilityRole="button" accessibilityLabel={`${e.title}, ${meta}`}>
        <View style={styles.odakUst}>
          <Hap etiket={davet ? `Davet · ${sahip}` : 'Yaklaşan etkinlik'} ton={davet ? 'seftali' : 'nane'} tur="cerceve" nokta style={styles.hapKisit} />
          <EtkinlikIkonu reason={e.reason} boyut={92} />
        </View>
        <Text style={styles.odakBaslik} numberOfLines={2} maxFontSizeMultiplier={1.2}>
          {e.title}
        </Text>
        <Text style={styles.meta} numberOfLines={2} maxFontSizeMultiplier={1.25}>
          {meta}
        </Text>
        <Text style={styles.kalan}>Başlamasına kalan</Text>
        <GradyanYazi boyut={44}>{geriSayim(Date.parse(e.startsAt), now)}</GradyanYazi>
      </Pressable>
      <View style={styles.gelenler}>
        {adlar.length ? <AvatarDizisi adlar={adlar} en={5} boyut={34} /> : null}
        <Text style={styles.gelenSayi} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {e.counts.going ? `${e.counts.going} kişi geliyor` : 'Henüz gelen yok'}
        </Text>
        <OkDugme onPress={() => open(e)} etiket={`${e.title} etkinliğini aç`} />
      </View>
      {davet ? (
        <View style={styles.dugmeler}>
          <CizgiDugme etiket="Gelemem" yukseklik={52} renk={Brand.pembe} testID="ana-gelemem" onPress={() => onYanit('notGoing')} style={styles.esnek} />
          <GradyanDugme etiket="Geliyorum" yukseklik={52} ikon="check" testID="ana-geliyorum" onPress={() => onYanit('going')} style={styles.esnek} />
        </View>
      ) : null}
    </GradyanKenarKart>
  );
}

/** Kartın sağ altındaki pastel gradyan yuvarlak ok düğmesi. */
function OkDugme({ onPress, etiket }: { onPress: () => void; etiket: string }) {
  const id = useSvgId('ok');
  const b = 52 * ETKIN_OLCEK;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={etiket} testID="ana-odak-ac" style={({ pressed }) => [{ width: b, height: b }, styles.ok, pressed && styles.basili]}>
      <Svg width={b} height={b} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            {pastelDuraklar()}
          </LinearGradient>
        </Defs>
        <Circle cx={b / 2} cy={b / 2} r={b / 2} fill={`url(#${id})`} />
      </Svg>
      {/* Web'de mutlak konumlu SVG'nin üstünde kalsın diye ikon ayrı katmanda. */}
      <View style={styles.okIkon}>
        <Icon name="chevron-right" size={24} color={Brand.koyuYazi} strokeWidth={2.8} />
      </View>
    </Pressable>
  );
}

/** Başlamış etkinlik (yoklama ya da parola bekleyen): gradyan kenarlı CANLI kart. */
function CanliKart({ e, now, metin, dugme, ikon, testID }: { e: KimGeliyoEvent; now: number; metin: string; dugme: string; ikon: 'bell-ring' | 'lock'; testID?: string }) {
  return (
    <GradyanKenarKart testID={testID} dolgu={Bosluk.b18}>
      <View style={styles.satir}>
        <EtkinlikIkonu reason={e.reason} boyut={56} />
        <View style={styles.esnek}>
          <Hap etiket={`CANLI · ${gecenSure(e.startsAt, now)} önce başladı`} ton="pembe" nokta style={styles.hapKisit} />
          <Text style={[styles.satirBaslik, styles.ust6]} numberOfLines={2}>
            {e.title} başladı
          </Text>
        </View>
      </View>
      <Text style={[styles.satirAlt, styles.ust12]}>{metin}</Text>
      <GradyanDugme etiket={dugme} ikon={ikon} yukseklik={52} onPress={() => open(e)} style={styles.ust12} />
    </GradyanKenarKart>
  );
}

const styles = StyleSheet.create({
  profilDugme: { minWidth: TOUCH_MIN, minHeight: TOUCH_MIN, alignItems: 'center', justifyContent: 'center' },
  akis: { gap: Bosluk.b14 },
  esnek: { flex: 1, minWidth: 0 },
  odakUst: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: Bosluk.b12 },
  hapKisit: { flexShrink: 1, maxWidth: '100%' },
  odakBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayac, lineHeight: 34, letterSpacing: -0.5, color: Brand.text, marginTop: Bosluk.b12 },
  meta: { fontFamily: BrandFonts.body, fontSize: Yazi.kart + 1, lineHeight: 23, color: Brand.textMuted, marginTop: Bosluk.b8 },
  kalan: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin + 1, color: Brand.textMuted, marginTop: Bosluk.b14 },
  gelenler: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, marginTop: Bosluk.b14 },
  gelenSayi: { flex: 1, minWidth: 0, fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.text },
  ok: { borderRadius: Kose.tam, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: `0px 0px 16px 0px ${Brand.pariltiSeftali}` },
  basili: { opacity: 0.85 },
  okIkon: { zIndex: 1 },
  bolum: { marginTop: -Bosluk.b10 },
  dugmeler: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b16 },
  liste: { gap: Bosluk.b10 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  bosSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  satirBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, lineHeight: 24, letterSpacing: -0.2, color: Brand.text },
  satirAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 22, color: Brand.textMuted, marginTop: Bosluk.b2 },
  ust6: { marginTop: Bosluk.b6 },
  ust12: { marginTop: Bosluk.b12 },
  hata: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.danger },
});
