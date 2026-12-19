import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { BildirimIzniKarti } from '@/components/kimgeliyo/bildirim-izni-karti';
import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { etkinligiAc as open, etkinlikKumeleri } from '@/components/kimgeliyo/etkinlik-listesi';
import { AnaSayfaIskelet } from '@/components/kimgeliyo/iskelet-kart';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { Dugme } from '@/components/ui/dugme';
import { sesCal } from '@/lib/ses';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { findReason } from '@/lib/event-reasons';
import { useFollow } from '@/lib/follow-context';
import { gecenSure, gelenAdlari } from '@/lib/etkinlik-gruplari';
import { formatShortDate, WEEKDAYS_TR } from '@/lib/date-utils';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { myInvite, needsParola, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { Bosluk, Kose } from '@/constants/olcu';

/** "Başladı" kartındaki zil kutusu (sıcak mercan tonu). */
const CANLI_ZEMIN = Brand.coralSurface;
const CANLI_IKON = Brand.coral;
const GUN_MS = 86400e3;
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const iki = (n: number) => String(n).padStart(2, '0');

/** Başlık: "Yarın kahve buluşması var." (gün adı 1 haftaya kadar, sonra kısa tarih). */
function gunlukBaslik(e: KimGeliyoEvent | undefined, now: number): string {
  if (!e) return 'Bugün sakin.';
  const d = new Date(e.startsAt);
  const bugun = new Date(now);
  const fark = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate()).getTime()) / GUN_MS);
  const gun = fark <= 0 ? 'Bugün' : fark === 1 ? 'Yarın' : fark < 7 ? GUNLER[d.getDay()] : formatShortDate(e.startsAt).split(' · ')[0];
  const ad = (findReason(e.reason)?.label ?? 'buluşma').replace(/ buluşması$/, '').toLocaleLowerCase('tr');
  return `${gun} ${ad} var.`;
}

/** Kısa gün ve saat: "Paz 20:00". */
function kisaGun(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${WEEKDAYS_TR[(d.getDay() + 6) % 7]} ${iki(d.getHours())}:${iki(d.getMinutes())}`;
}

/** Geri sayım: 1 günden az "13 sa 00 dk", fazlası "3 g 4 sa". */
function geriSayim(target: number, now: number): string {
  const ms = Math.max(0, target - now);
  const h = Math.floor((ms % GUN_MS) / 3600e3);
  const m = Math.floor((ms % 3600e3) / 60e3);
  return ms < GUN_MS ? `${h} sa ${iki(m)} dk` : `${Math.floor(ms / GUN_MS)} g ${h} sa`;
}

/**
 * Ana sayfa (yeni-1 tasarımı 6): selam + günün başlığı, bekleyen davet hapı, "Sıradaki" iki küçük kart
 * ve odak kartı (en yakın davet ya da buluşma: geri sayım, gelenler, Gelemem / Geliyorum). Kaydırma yok.
 */
export default function HomeScreen() {
  const now = useNow();
  const { profile, session } = useAuth();
  const { events, eventsStatus, eventsError, refreshEvents, respond } = useKimGeliyo();
  const { refreshNotifications } = useFollow();
  const [rsvpErr, setRsvpErr] = useState('');
  // Ana ekran her açıldığında etkinlikler ve zil rozeti sunucudan tazelenir (arka planda sorgu yok).
  useFocusEffect(
    useCallback(() => {
      refreshNotifications();
      void refreshEvents();
    }, [refreshNotifications, refreshEvents]),
  );
  const firstName = (profile?.full_name || profile?.username || '').split(' ')[0];
  const me = session?.userId;
  const { upcoming, invites, live: toClose, siradaki } = etkinlikKumeleri(events, me, now);
  // Davetli olduğum, başlamış ve parolası olan etkinlik: parolayı girmem bekleniyor.
  const parolaBekleyen = events.filter((e) => needsParola(e, now));
  // Odak: yanıt bekleyen en yakın davet, yoksa en yakın buluşma.
  const gelecek = [...upcoming, ...invites].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const odak = invites[0] ?? upcoming[0];
  const kucukler = gelecek.filter((e) => e !== odak).slice(0, 2);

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

  return (
    <Screen sigdir header={<AppHeader right={<ZilDugmesi />} />} footer={<SiteYazisi />}>
      <Text style={styles.hello} maxFontSizeMultiplier={1.15}>
        {firstName ? `Merhaba ${firstName},` : 'Merhaba,'}
      </Text>
      <Text style={styles.baslik} maxFontSizeMultiplier={1.15} accessibilityRole="header" numberOfLines={2}>
        {eventsStatus === 'ready' ? gunlukBaslik(gelecek[0], now) : ' '}
      </Text>

      {eventsStatus === 'error' ? <LoadError message={eventsError ?? ''} onRetry={refreshEvents} testID="ana-sayfa-hata" /> : null}

      {eventsStatus !== 'ready' ? null : (
        <>
          {invites.length ? (
            <Pressable onPress={() => router.navigate('/etkinlikler')} accessibilityRole="button" testID="ana-davetler" style={({ pressed }) => [styles.hap, pressed && { opacity: 0.85 }]}>
              <View style={styles.hapNokta} />
              <Text style={styles.hapYazi} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                {invites.length} davet cevabını bekliyor
              </Text>
              <Icon name="chevron-right" size={16} color={Brand.text} />
            </Pressable>
          ) : null}

          <BildirimIzniKarti events={events} />

      {toClose.map((e) => (
        <View key={e.id} style={styles.live}>
          <View style={styles.liveHead}>
            <View style={styles.liveIcon}>
              <Icon name="bell-ring" size={27} color={CANLI_IKON} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.liveTagRow}>
                <View style={styles.liveDot} />
                <Text style={styles.liveTag} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                  CANLI · {gecenSure(e.startsAt, now)} önce başladı
                </Text>
              </View>
              <Text style={styles.liveTitle} numberOfLines={2}>
                {e.title} başladı
              </Text>
            </View>
          </View>
          <Text style={styles.liveSub}>Kim geldi? Katılımı işaretle, etkinliği kapat.</Text>
          <Pressable
            onPress={() => open(e)}
            accessibilityRole="button"
            accessibilityLabel={`${e.title}: yoklamayı başlat`}
            style={({ pressed }) => [styles.liveBtn, pressed && { opacity: 0.85 }]}>
            <Text style={styles.liveBtnText} maxFontSizeMultiplier={1.2}>
              Yoklamayı başlat
            </Text>
            <Icon name="chevron-right" size={20} color={Brand.black} />
          </Pressable>
        </View>
      ))}

      {parolaBekleyen.map((e) => (
        <View key={`parola-${e.id}`} style={styles.live} testID="parola-gir-karti">
          <View style={styles.liveHead}>
            <View style={styles.liveIcon}>
              <Icon name="lock" size={25} color={CANLI_IKON} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.liveTagRow}>
                <View style={styles.liveDot} />
                <Text style={styles.liveTag} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                  CANLI · {gecenSure(e.startsAt, now)} önce başladı
                </Text>
              </View>
              <Text style={styles.liveTitle} numberOfLines={2}>
                {e.title} başladı
              </Text>
            </View>
          </View>
          <Text style={styles.liveSub}>Etkinlik başladı. Düzenleyenin verdiği parolayı gir.</Text>
          <Pressable
            onPress={() => open(e)}
            accessibilityRole="button"
            accessibilityLabel={`${e.title}: parolayı gir`}
            style={({ pressed }) => [styles.liveBtn, pressed && { opacity: 0.85 }]}>
            <Text style={styles.liveBtnText} maxFontSizeMultiplier={1.2}>
              Parolayı gir
            </Text>
            <Icon name="chevron-right" size={20} color={Brand.black} />
          </Pressable>
        </View>
      ))}

          {kucukler.length ? (
            <>
              <View style={styles.bolum}>
                <Text style={styles.bolumYazi} accessibilityRole="header">
                  Sıradaki
                </Text>
                <Pressable onPress={() => router.navigate('/etkinlikler')} accessibilityRole="link" testID="ana-tum-etkinlikler" hitSlop={12}>
                  <Text style={styles.tumu}>Tümü ({siradaki.length + invites.length})</Text>
                </Pressable>
              </View>
              <View style={styles.kucukler}>
                {kucukler.map((e) => (
                  <KucukKart key={e.id} e={e} me={me} />
                ))}
                {kucukler.length === 1 ? <View style={{ flex: 1 }} /> : null}
              </View>
            </>
          ) : null}

          {odak ? (
            <OdakKarti e={odak} me={me} now={now} onYanit={(r) => yanitla(odak, r)} />
          ) : (
            <Pressable
              onPress={() => {
                sesCal('etkinlik_olustur');
                router.push('/yeni-etkinlik');
              }}
              accessibilityRole="button"
              testID="ana-yeni-etkinlik"
              style={({ pressed }) => [styles.odak, styles.empty, pressed && { opacity: 0.85 }]}>
              <View style={styles.emptyIcon}>
                <Icon name="plus" size={26} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.etiket}>YAKLAŞAN BULUŞMA YOK</Text>
                <Text style={styles.emptyText}>Bir sebep seç, arkadaşlarını çağır.</Text>
              </View>
            </Pressable>
          )}
          {rsvpErr ? <Text style={styles.hata}>{rsvpErr}</Text> : null}
        </>
      )}
      {eventsStatus === 'loading' ? <AnaSayfaIskelet /> : null}
    </Screen>
  );
}

/** "Sıradaki" küçük kartı: ikon, başlık, durum noktası ve kısa gün. */
function KucukKart({ e, me }: { e: KimGeliyoEvent; me: string | undefined }) {
  const rsvp = myInvite(e, me)?.rsvp;
  const renk = e.myRole === 'owner' ? Brand.yellow : rsvp === 'going' ? Brand.success : Brand.warning;
  return (
    <Pressable onPress={() => open(e)} accessibilityRole="button" testID={`ana-siradaki-${e.id}`} style={({ pressed }) => [styles.kucuk, pressed && { opacity: 0.85 }]}>
      <ReasonBadge reason={e.reason} size={32} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.kucukBaslik} numberOfLines={1}>
          {findReason(e.reason)?.label ?? e.title}
        </Text>
        <View style={styles.satir}>
          <View style={[styles.nokta, { backgroundColor: renk }]} />
          <Text style={styles.kucukAlt} numberOfLines={1}>
            {kisaGun(e.startsAt)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

/** Odak kartı: davet ya da en yakın buluşma; geri sayım çizgisi, gelenler ve (davetse) Gelemem / Geliyorum. */
function OdakKarti({ e, me, now, onYanit }: { e: KimGeliyoEvent; me: string | undefined; now: number; onYanit: (r: 'going' | 'notGoing') => void }) {
  const hedef = Date.parse(e.startsAt);
  const davet = e.myRole === 'invitee' && myInvite(e, me)?.rsvp !== 'going';
  const sahip = (e.owner.full_name || e.owner.username || '').split(' ')[0];
  const oran = 1 - Math.min(1, Math.max(0, hedef - now) / (7 * GUN_MS));
  const going = e.invitees.filter((p) => p.rsvp === 'going');
  const adlar = going.map((p) => p.full_name.split(' ')[0]).filter(Boolean);
  const kisa = formatShortDate(e.startsAt).split(' · ');
  return (
    <View style={styles.odak} testID="ana-odak-karti">
      <View style={styles.serit} />
      <Pressable onPress={() => open(e)} accessibilityRole="button" style={styles.odakUst}>
        <ReasonBadge reason={e.reason} size={56} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.etiket} numberOfLines={1}>
            {davet ? `DAVET · ${sahip.toLocaleUpperCase('tr')}'DEN` : 'EN YAKIN BULUŞMA'}
          </Text>
          <Text style={styles.odakBaslik} numberOfLines={1}>
            {e.title}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {kisa[0].split(' ')[0]} {kisa[1]}
            {e.location?.name ? ` · ${e.location.name}` : ''}
          </Text>
        </View>
      </Pressable>
      <View style={styles.sayacSatir}>
        <Text style={styles.sayac} maxFontSizeMultiplier={1.1}>
          {geriSayim(hedef, now)}
        </Text>
        <Text style={styles.sonra}>sonra</Text>
      </View>
      <View style={styles.cizgi}>
        <View style={[styles.cizgiDolu, { width: `${Math.round(oran * 100)}%` }]} />
        <View style={[styles.cizgiBas, { left: `${Math.round(oran * 100)}%` }]} />
        <View style={styles.cizgiSon} />
      </View>
      <View style={styles.cizgiAlt}>
        <Text style={styles.cizgiYazi}>Şimdi</Text>
        <Text style={styles.cizgiYazi}>{kisaGun(e.startsAt)}</Text>
      </View>
      <View style={styles.ayrac} />
      <View style={styles.gelenler}>
        {going.length ? (
          <View style={{ flexDirection: 'row' }}>
            {going.slice(0, 4).map((f, i) => (
              <View key={f.id} style={[styles.yuz, { marginLeft: i ? -8 : 0 }]}>
                <UyeAvatar person={f} size={32} />
              </View>
            ))}
            {going.length > 4 ? (
              <View style={[styles.yuz, styles.fazla]}>
                <Text style={styles.fazlaYazi}>+{going.length - 4}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.gelenSayi} numberOfLines={1}>
            {e.counts.going} geliyor
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {adlar.length ? gelenAdlari(adlar) : 'Henüz gelen yok'}
          </Text>
        </View>
      </View>
      {davet ? (
        <View style={styles.dugmeler}>
          <Dugme tur="ikinci" etiket="Gelemem" yukseklik={52} testID="ana-gelemem" onPress={() => onYanit('notGoing')} style={{ flex: 0.6 }} />
          <Dugme etiket="Geliyorum" yukseklik={52} testID="ana-geliyorum" ikon={<Icon name="check" size={20} color={Brand.black} strokeWidth={2.6} />} onPress={() => onYanit('going')} style={{ flex: 1 }} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hello: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.textMuted, marginTop: Bosluk.b8 },
  baslik: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: 48, letterSpacing: 0.3, color: Brand.text, marginTop: Bosluk.b2 },
  hap: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: Bosluk.b8, marginTop: Bosluk.b12, paddingHorizontal: Bosluk.b14, minHeight: 36, borderRadius: Kose.k20, borderWidth: 1, borderColor: Brand.yellowA45, backgroundColor: Brand.surface },
  hapNokta: { width: 8, height: 8, borderRadius: Kose.k4, backgroundColor: Brand.yellow },
  hapYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  bolum: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Bosluk.b20, marginBottom: Bosluk.b8 },
  bolumYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.textMuted },
  tumu: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.yellow },
  kucukler: { flexDirection: 'row', gap: Bosluk.b8 },
  kucuk: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, padding: Bosluk.b10, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.surface },
  kucukBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  kucukAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  satir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, marginTop: Bosluk.b2 },
  nokta: { width: 7, height: 7, borderRadius: Kose.k4 },
  odak: { marginTop: Bosluk.b16, padding: Bosluk.b16, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.surfaceRaised, overflow: 'hidden' },
  serit: { position: 'absolute', top: 0, left: Bosluk.b24, width: 120, height: 3, borderRadius: 2, backgroundColor: Brand.yellow },
  odakUst: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  etiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1, color: Brand.yellow },
  odakBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text, marginTop: Bosluk.b2 },
  meta: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b2 },
  sayacSatir: { flexDirection: 'row', alignItems: 'baseline', gap: Bosluk.b10, marginTop: Bosluk.b14 },
  sayac: { fontFamily: BrandFonts.display, fontSize: Yazi.sayac, letterSpacing: 0.3, color: Brand.text },
  sonra: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.textMuted },
  cizgi: { height: 14, justifyContent: 'center', marginTop: Bosluk.b8 },
  cizgiDolu: { position: 'absolute', left: 0, height: 3, borderRadius: 2, backgroundColor: Brand.yellow },
  cizgiBas: { position: 'absolute', width: 12, height: 12, marginLeft: -6, borderRadius: 6, backgroundColor: Brand.yellow, boxShadow: `0 0 10px 2px ${Brand.yellowA45}` },
  cizgiSon: { position: 'absolute', right: 0, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: Brand.yellow, backgroundColor: Brand.surfaceRaised },
  cizgiAlt: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Bosluk.b4 },
  cizgiYazi: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  ayrac: { height: 1, backgroundColor: Brand.line, marginTop: Bosluk.b12 },
  gelenler: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, marginTop: Bosluk.b12 },
  yuz: { borderRadius: 18, borderWidth: 2, borderColor: Brand.surfaceRaised },
  fazla: { width: 36, height: 36, marginLeft: -8, alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.yellow },
  fazlaYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.black },
  gelenSayi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  dugmeler: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b14 },
  hata: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.danger, marginTop: Bosluk.b8 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  emptyIcon: { width: 48, height: 48, borderRadius: Kose.k12, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.text, marginTop: Bosluk.b4 },
  // "Başladı" kartı (Doktor seçti, 15 Ara 2026, tasarım 4 "Parlayan kart": tasarim/ana-sayfa/4-baslandi-parlayan-kart.png).
  live: {
    marginTop: Bosluk.b18,
    padding: Bosluk.b18,
    borderRadius: Kose.k16,
    borderWidth: 2,
    borderColor: Brand.yellow,
    backgroundColor: Brand.surface,
    boxShadow: `0 0 18px 2px ${Brand.yellowA35}`,
  },
  liveHead: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10 },
  liveIcon: { width: 48, height: 48, borderRadius: 19, backgroundColor: CANLI_ZEMIN, alignItems: 'center', justifyContent: 'center' },
  liveTagRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6 },
  liveDot: { width: 8, height: 8, borderRadius: Kose.k4, backgroundColor: Brand.danger },
  liveTag: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 0.8, color: Brand.danger },
  liveTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text, marginTop: Bosluk.b2 },
  liveSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b12 },
  liveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b8,
    minHeight: 46,
    marginTop: Bosluk.b14,
    borderRadius: Kose.k12,
    backgroundColor: Brand.yellow,
  },
  liveBtnText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.black },
});
