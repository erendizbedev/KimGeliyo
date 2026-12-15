import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import Svg, { Circle } from 'react-native-svg';

import { AppHeader, brandStyles, Label, Screen } from '@/components/drawer/brand-ui';
import { Icon, ReasonBadge, REASON_TONES } from '@/components/kimgeliyo/icon';
import { etkinligiAc as open, etkinlikKumeleri } from '@/components/kimgeliyo/etkinlik-listesi';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { sesCal } from '@/lib/ses';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { ARAYUZ_OLCEGI } from '@/constants/olcek';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { useFollow } from '@/lib/follow-context';
import { tumEtkinlikOzeti } from '@/lib/etkinlik-gruplari';
import { formatShortDate, halkaSayaci, WEEKDAYS_TR } from '@/lib/date-utils';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { needsParola, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { haftaBasi, haftaGunleri } from '@/lib/zaman-secici';

/** "Başladı" kartındaki zil kutusu (sıcak mercan tonu). */
const CANLI_ZEMIN = '#3B2420';
const CANLI_IKON = '#FF8A6B';
/** Halka sayacın çapı: StyleSheet ölçeğiyle aynı küçülür. */
const HALKA = 64 * ARAYUZ_OLCEGI;

export default function HomeScreen() {
  const now = useNow();
  const { profile, session } = useAuth();
  const { events, eventsStatus, eventsError, refreshEvents } = useKimGeliyo();
  const { refreshNotifications } = useFollow();
  // Ana ekran her açıldığında etkinlikler ve zil rozeti sunucudan tazelenir (arka planda sorgu yok).
  useFocusEffect(
    useCallback(() => {
      refreshNotifications();
      void refreshEvents();
    }, [refreshNotifications, refreshEvents]),
  );
  const firstName = (profile?.full_name || profile?.username || '').split(' ')[0];
  // Tasarım 16: listeler Etkinlikler sekmesinde; burada CANLI kart, yaklaşan kart, hafta şeridi ve özet satırı.
  const { upcoming, invites, live: toClose, siradaki } = etkinlikKumeleri(events, session?.userId, now);
  const next = upcoming[0];
  // Davetli olduğum, başlamış ve parolası olan etkinlik: parolayı girmem bekleniyor.
  const parolaBekleyen = events.filter((e) => needsParola(e, now));

  return (
    <Screen
      header={
        <AppHeader
          title="KimGeliyo"
          accent="?"
          logo
          right={<ZilDugmesi />}
        />
      }>
      <Text style={styles.hello} maxFontSizeMultiplier={1.15} accessibilityRole="header">
        {firstName ? `Merhaba ${firstName},` : 'Merhaba,'}
      </Text>

      {eventsStatus === 'error' ? <LoadError message={eventsError ?? ''} onRetry={refreshEvents} testID="ana-sayfa-hata" /> : null}

      {eventsStatus !== 'ready' ? null : (
        <>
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

      {next ? (
        <Pressable onPress={() => open(next)} accessibilityRole="button" style={({ pressed }) => [brandStyles.card, styles.nextCard, pressed && { opacity: 0.85 }]}>
          <View style={styles.nextHead}>
            <Halka target={Date.parse(next.startsAt)} now={now} />
            <View style={{ flex: 1 }}>
              <Label>Yaklaşan buluşma</Label>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {next.title}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {formatShortDate(next.startsAt)}
                {next.location?.name ? ` · ${next.location.name}` : ''}
              </Text>
            </View>
            <ReasonBadge reason={next.reason} size={48} />
          </View>
          <View style={styles.divider} />
          <Going event={next} />
        </Pressable>
      ) : (
        <Pressable
          onPress={() => {
            sesCal('etkinlik_olustur');
            router.push('/yeni-etkinlik');
          }}
          accessibilityRole="button"
          testID="ana-yeni-etkinlik"
          style={({ pressed }) => [brandStyles.card, styles.nextCard, styles.empty, pressed && { opacity: 0.85 }]}>
          <View style={styles.emptyIcon}>
            <Icon name="plus" size={26} />
          </View>
          <View style={{ flex: 1 }}>
            <Label>Yaklaşan buluşma yok</Label>
            <Text style={styles.emptyText}>Bir sebep seç, arkadaşlarını çağır.</Text>
          </View>
        </Pressable>
      )}

      <Text style={styles.weekLabel} maxFontSizeMultiplier={1.15}>
        Bu hafta
      </Text>
      <HaftaSeridi events={events} now={now} />

      <TumEtkinlikler davet={invites.length} siradaki={siradaki.length} />
        </>
      )}
      {eventsStatus === 'loading' ? <Text style={styles.loading}>Buluşmalar yükleniyor…</Text> : null}
    </Screen>
  );
}

/** Başlayalı ne kadar oldu: "20 dk", "2 saat", "3 gün". */
function gecenSure(startsAt: string, now: number) {
  const dk = Math.max(1, Math.floor((now - Date.parse(startsAt)) / 60e3));
  if (dk < 60) return `${dk} dk`;
  const saat = Math.floor(dk / 60);
  return saat < 24 ? `${saat} saat` : `${Math.floor(saat / 24)} gün`;
}

/** Geri sayım halkası (tasarım 15): 1 günden az kala "20:54 / sa : dk", fazlasında "3g / 4sa 12dk". */
function Halka({ target, now }: { target: number; now: number }) {
  const { ust, alt, oran } = halkaSayaci(target, now);
  const kalinlik = 4 * ARAYUZ_OLCEGI;
  const r = (HALKA - kalinlik) / 2 - 1;
  const c = HALKA / 2;
  const cevre = 2 * Math.PI * r;
  return (
    <View style={styles.ring} accessibilityLabel={`Kalan süre ${ust} ${alt}`}>
      <Svg width={HALKA} height={HALKA} style={StyleSheet.absoluteFill}>
        <Circle cx={c} cy={c} r={r} stroke={Brand.line} strokeWidth={kalinlik} fill={Brand.black} />
        {oran > 0 ? (
          <Circle
            cx={c}
            cy={c}
            r={r}
            stroke={Brand.yellow}
            strokeWidth={kalinlik}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${cevre} ${cevre}`}
            strokeDashoffset={cevre * (1 - oran)}
            transform={`rotate(-90 ${c} ${c})`}
          />
        ) : null}
      </Svg>
      <Text style={styles.ringNum} maxFontSizeMultiplier={1}>
        {ust}
      </Text>
      <Text style={styles.ringSub} maxFontSizeMultiplier={1}>
        {alt}
      </Text>
    </View>
  );
}

/** "Mert", "Mert ve Zeynep", "Mert, Zeynep ve Ali", "Mert, Zeynep ve 2 kişi". */
function gelenAdlari(adlar: string[]) {
  if (adlar.length <= 2) return adlar.join(' ve ');
  if (adlar.length === 3) return `${adlar[0]}, ${adlar[1]} ve ${adlar[2]}`;
  return `${adlar[0]}, ${adlar[1]} ve ${adlar.length - 2} kişi`;
}

function Going({ event }: { event: KimGeliyoEvent }) {
  const c = event.counts;
  const going = event.invitees.filter((p) => p.rsvp === 'going');
  const adlar = going.map((p) => p.full_name.split(' ')[0]).filter(Boolean);
  return (
    <View style={styles.going}>
      {going.length ? (
        <View style={{ flexDirection: 'row' }}>
          {going.slice(0, 4).map((f, i) => (
            <View key={f.id} style={[styles.face, { marginLeft: i ? -10 : 0 }]}>
              <UyeAvatar person={f} size={34} />
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={styles.goingNames} numberOfLines={1}>
          {adlar.length ? gelenAdlari(adlar) : 'Henüz gelen yok'}
        </Text>
        <View style={styles.goingLine}>
          <View style={styles.goingDot} />
          <Text style={styles.goingText} numberOfLines={1}>
            <Text style={{ color: Brand.success, fontFamily: BrandFonts.bodyMedium }}>{c.going} geliyor</Text> · {c.notGoing} gelmiyor · {c.pending} bekliyor
          </Text>
        </View>
      </View>
    </View>
  );
}

const gunAnahtari = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Bu haftanın şeridi (Pzt→Paz): bugün sarı; etkinlik olan günde sebep renginde nokta. */
function HaftaSeridi({ events, now }: { events: KimGeliyoEvent[]; now: number }) {
  const bugun = new Date(now);
  const gunler = haftaGunleri(haftaBasi(bugun));
  const renk = new Map<string, string>();
  for (const e of events) {
    const d = new Date(e.startsAt);
    if (Number.isNaN(d.getTime())) continue;
    const k = gunAnahtari(d);
    if (!renk.has(k)) renk.set(k, (e.reason ? REASON_TONES[e.reason]?.fg : undefined) ?? Brand.yellow);
  }
  const bugunK = gunAnahtari(bugun);
  return (
    <View style={styles.week} accessibilityLabel="Bu hafta">
      {gunler.map((g, i) => {
        const k = gunAnahtari(g);
        const on = k === bugunK;
        const nokta = renk.get(k);
        return (
          <View key={k} style={[styles.day, on && styles.dayOn]}>
            <Text style={[styles.dayName, on && { color: Brand.black }]} maxFontSizeMultiplier={1.1}>
              {WEEKDAYS_TR[i]}
            </Text>
            <Text style={[styles.dayNum, on && { color: Brand.black }]} maxFontSizeMultiplier={1.1}>
              {g.getDate()}
            </Text>
            <View style={[styles.dayDot, { backgroundColor: nokta ? (on ? Brand.black : nokta) : 'transparent' }]} />
          </View>
        );
      })}
    </View>
  );
}

/** "Tüm etkinlikler" satırı (tasarım 16): Etkinlikler sekmesine geçer. */
function TumEtkinlikler({ davet, siradaki }: { davet: number; siradaki: number }) {
  const o = tumEtkinlikOzeti(davet, siradaki);
  return (
    <Pressable
      onPress={() => router.navigate('/etkinlikler')}
      accessibilityRole="button"
      testID="ana-tum-etkinlikler"
      style={({ pressed }) => [styles.all, pressed && { opacity: 0.85 }]}>
      <View style={styles.allIcon}>
        <Icon name="calendar-days" size={22} color={Brand.yellow} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.allTitle} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          Tüm etkinlikler
        </Text>
        <View style={styles.allLine}>
          {o.davet ? <View style={styles.allDot} /> : null}
          <Text style={styles.allSub} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {o.bos ? 'Tüm buluşmaların burada' : null}
            {o.davet ? <Text style={styles.allSubOn}>{o.davet}</Text> : null}
            {o.davet && o.siradaki ? ' · ' : null}
            {o.siradaki}
          </Text>
        </View>
      </View>
      <Icon name="chevron-right" size={20} color={Brand.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hello: { fontFamily: 'Anton', fontSize: 32, lineHeight: 38, letterSpacing: 0.3, color: Brand.text },
  nextCard: { marginTop: 18 },
  // "Başladı" kartı (Doktor seçti, 15 Ara 2026, tasarım 4 "Parlayan kart": tasarim/ana-sayfa/4-baslandi-parlayan-kart.png).
  live: {
    marginTop: 18,
    padding: 18,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: Brand.yellow,
    backgroundColor: Brand.surface,
    boxShadow: '0 0 18px 2px rgba(232,182,76,0.35)',
  },
  liveHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  liveIcon: { width: 48, height: 48, borderRadius: 19, backgroundColor: CANLI_ZEMIN, alignItems: 'center', justifyContent: 'center' },
  liveTagRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Brand.danger },
  liveTag: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 0.8, color: Brand.danger },
  liveTitle: { fontFamily: BrandFonts.headingBold, fontSize: 19, color: Brand.text, marginTop: 2 },
  liveSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: 12 },
  liveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    marginTop: 14,
    borderRadius: 14,
    backgroundColor: Brand.yellow,
  },
  liveBtnText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.black },
  // Yaklaşan kart, hafta şeridi, sekmeler ve hızlı yanıt (Doktor seçti, 15 Ara 2026: tasarim/ana-sayfa/15-secim-13-son.png).
  nextHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ring: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  ringNum: { fontFamily: BrandFonts.headingBold, fontSize: 15, lineHeight: 18, color: Brand.yellow },
  ringSub: { fontFamily: BrandFonts.bodyMedium, fontSize: 9, lineHeight: 11, color: Brand.textMuted },
  cardTitle: { fontFamily: BrandFonts.headingBold, fontSize: 18, lineHeight: 23, color: Brand.yellow, marginTop: 4 },
  meta: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.textMuted, marginTop: 4 },
  divider: { height: 1, backgroundColor: Brand.line, marginTop: 12 },
  going: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  face: { borderRadius: 19, borderWidth: 2, borderColor: Brand.surface },
  goingNames: { fontFamily: BrandFonts.bodySemiBold, fontSize: 13, color: Brand.text },
  goingLine: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  goingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Brand.success },
  goingText: { flex: 1, fontFamily: BrandFonts.body, fontSize: 12, color: Brand.textMuted },
  weekLabel: { fontFamily: BrandFonts.bodySemiBold, fontSize: 13, color: Brand.textMuted, marginTop: 24, marginLeft: 2 },
  week: { flexDirection: 'row', gap: 6, marginTop: 8 },
  day: {
    flex: 1,
    height: 62,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dayOn: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  dayName: { fontFamily: BrandFonts.bodyMedium, fontSize: 11, color: Brand.textMuted },
  dayNum: { fontFamily: BrandFonts.headingBold, fontSize: 17, color: Brand.text },
  dayDot: { width: 6, height: 6, borderRadius: 3, marginTop: 2 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  emptyIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.text, marginTop: 4 },
  // "Tüm etkinlikler" satırı (Doktor seçti, 15 Ara 2026: tasarim/ana-sayfa/16-ana-sayfa-sekmesiz.png).
  all: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    marginTop: 22,
    padding: 12,
    paddingRight: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  allIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  allTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: 15, color: Brand.text },
  allLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  allDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Brand.yellow },
  allSub: { flexShrink: 1, fontFamily: BrandFonts.body, fontSize: 12, color: Brand.textMuted },
  allSubOn: { fontFamily: BrandFonts.bodyMedium, color: Brand.yellow },
  loading: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: 18 },
});
