import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import Svg, { Circle } from 'react-native-svg';

import { AppHeader, brandStyles, Label, Screen } from '@/components/drawer/brand-ui';
import { Icon, ReasonBadge, REASON_TONES } from '@/components/kimgeliyo/icon';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { SegmentTabs } from '@/components/kimgeliyo/segment-tabs';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { sesCal } from '@/lib/ses';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { ARAYUZ_OLCEGI } from '@/constants/olcek';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { useFollow } from '@/lib/follow-context';
import { errorToMessage } from '@/lib/errors';
import { formatEventDate, formatShortDate, halkaSayaci, WEEKDAYS_TR } from '@/lib/date-utils';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { myInvite, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { haftaBasi, haftaGunleri } from '@/lib/zaman-secici';

/** "Başladı" kartındaki zil kutusu (sıcak mercan tonu). */
const CANLI_ZEMIN = '#3B2420';
const CANLI_IKON = '#FF8A6B';
/** Davet satırındaki hızlı yanıt düğmelerinin zeminleri (tasarım 15). */
const GELIYOR_ZEMIN = '#1F3324';
const GELMIYOR_ZEMIN = '#3B2420';
/** Halka sayacın çapı: StyleSheet ölçeğiyle aynı küçülür. */
const HALKA = 64 * ARAYUZ_OLCEGI;

type HomeTab = 'siradaki' | 'davetler' | 'gecmis';

const open = (e: KimGeliyoEvent) => router.push({ pathname: '/etkinlik/[id]', params: { id: e.id } });

export default function HomeScreen() {
  const now = useNow();
  const { profile, session } = useAuth();
  const { events, eventsStatus, eventsError, refreshEvents, respond } = useKimGeliyo();
  const [rsvpErr, setRsvpErr] = useState('');
  const { refreshNotifications } = useFollow();
  // Ana ekran her açıldığında etkinlikler ve zil rozeti sunucudan tazelenir (arka planda sorgu yok).
  useFocusEffect(
    useCallback(() => {
      refreshNotifications();
      void refreshEvents();
    }, [refreshNotifications, refreshEvents]),
  );
  const firstName = (profile?.full_name || profile?.username || '').split(' ')[0];
  const me = session?.userId;

  // Gelecekteki buluşmalarım: düzenlediklerim ve "Katılıyorum" dediklerim.
  const future = events.filter((e) => Date.parse(e.startsAt) > now);
  const upcoming = future.filter((e) => e.myRole === 'owner' || myInvite(e, me)?.rsvp === 'going');
  // Davetlerin: başkalarının çağırdığı, henüz "Katılıyorum" demediğin buluşmalar.
  const invites = future.filter((e) => e.myRole === 'invitee' && myInvite(e, me)?.rsvp !== 'going');
  const past = events.filter((e) => Date.parse(e.startsAt) <= now).reverse();
  const toClose = past.filter((e) => e.permissions.canClose);
  const next = upcoming[0];
  const rest = upcoming.slice(1);
  // Yerleşim 3: listeler sekmeli, tek seferde biri görünür. Seçilmemişse bekleyen davet varsa Davetler açılır.
  const [picked, setPicked] = useState<HomeTab | null>(null);
  const tab: HomeTab = picked ?? (invites.length ? 'davetler' : 'siradaki');

  /** Davete hızlı yanıt: etkinlik ekranındaki aynı istek ve aynı sesler. */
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

      <HaftaSeridi events={events} now={now} />

      <SegmentTabs
        testID="ana-sekmeler"
        variant="kutu"
        value={tab}
        onChange={setPicked}
        options={[
          { key: 'siradaki', label: 'Sıradaki', count: rest.length, testID: 'ana-sekme-siradaki' },
          { key: 'davetler', label: 'Davetler', count: invites.length, testID: 'ana-sekme-davetler' },
          { key: 'gecmis', label: 'Geçmiş', count: past.length, testID: 'ana-sekme-gecmis' },
        ]}
      />

      {tab === 'siradaki' ? (
        rest.length ? (
          rest.map((e) => <EventRow key={e.id} e={e} onPress={() => open(e)} sub={subline(e)} pill={`${e.counts.going} geliyor`} ok />)
        ) : (
          <Text style={styles.rowSub}>Başka sıradaki buluşman yok.</Text>
        )
      ) : null}

      {tab === 'davetler' ? (
        invites.length ? (
          <>
            {rsvpErr ? <Text style={styles.err}>{rsvpErr}</Text> : null}
            {invites.map((e) => {
              const hayir = myInvite(e, me)?.rsvp === 'notGoing';
              return (
                <EventRow key={e.id} e={e} onPress={() => open(e)} sub={subline(e)}>
                  <View style={styles.answers}>
                    <Pressable
                      onPress={() => yanitla(e, 'going')}
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityLabel={`${e.title}: Geliyorum`}
                      testID={`ana-geliyorum-${e.id}`}
                      style={({ pressed }) => [styles.answer, styles.answerYes, pressed && { opacity: 0.8 }]}>
                      <Icon name="check" size={18} color={Brand.success} strokeWidth={2.4} />
                      <Text style={[styles.answerText, { color: Brand.success }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                        Geliyorum
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        if (!hayir) yanitla(e, 'notGoing');
                      }}
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityState={{ selected: hayir }}
                      accessibilityLabel={`${e.title}: Gelmiyorum`}
                      testID={`ana-gelmiyorum-${e.id}`}
                      style={({ pressed }) => [styles.answer, hayir ? styles.answerNoOn : styles.answerNo, pressed && { opacity: 0.8 }]}>
                      <Icon name="x" size={18} color={hayir ? Brand.black : Brand.danger} strokeWidth={2.4} />
                      <Text style={[styles.answerText, { color: hayir ? Brand.black : Brand.danger }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                        Gelmiyorum
                      </Text>
                    </Pressable>
                  </View>
                </EventRow>
              );
            })}
          </>
        ) : (
          <Text style={styles.rowSub}>Şimdilik yeni davet yok. Seni takip edenler bir buluşmaya çağırınca burada görünür.</Text>
        )
      ) : null}

      {tab === 'gecmis' ? (
        past.length ? (
          past.map((e) => (
            <EventRow key={e.id} e={e} onPress={() => open(e)} sub={subline(e)} pill={e.closedAt ? `Kapandı · ${e.comments.length} yorum` : 'Yoklama bekliyor'} ok={!!e.closedAt} />
          ))
        ) : (
          <Text style={styles.rowSub}>Henüz geçmiş buluşman yok.</Text>
        )
      ) : null}
        </>
      )}
      {eventsStatus === 'loading' ? <Text style={[styles.rowSub, { marginTop: 18 }]}>Buluşmalar yükleniyor…</Text> : null}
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

/** Tarih; başkasının etkinliğinde düzenleyenin adıyla. */
function subline(e: KimGeliyoEvent) {
  return e.myRole === 'owner' ? formatEventDate(e.startsAt) : `${e.owner.full_name} · ${formatEventDate(e.startsAt)}`;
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

function EventRow({
  e,
  reason,
  title,
  sub,
  pill,
  ok,
  onPress,
  children,
}: {
  e?: KimGeliyoEvent;
  reason?: string;
  title?: string;
  sub: string;
  pill?: string;
  ok?: boolean;
  onPress?: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <ReasonBadge reason={e?.reason ?? reason} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {e?.title ?? title}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {sub}
        </Text>
        {pill ? (
          <Text style={[styles.pill, ok ? styles.pillOk : styles.pillWait]} maxFontSizeMultiplier={1.2}>
            {pill}
          </Text>
        ) : null}
        {children}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hello: { fontFamily: 'Anton', fontSize: 32, lineHeight: 38, letterSpacing: 0.3, color: Brand.text },
  nextCard: { marginTop: 14 },
  // "Başladı" kartı (Doktor seçti, 15 Ara 2026, tasarım 4 "Parlayan kart": tasarim/ana-sayfa/4-baslandi-parlayan-kart.png).
  live: {
    marginTop: 14,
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
  week: { flexDirection: 'row', gap: 6, marginTop: 12 },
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
  answers: { flexDirection: 'row', gap: 10, marginTop: 10 },
  answer: { flex: 1, minHeight: 40, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 6 },
  answerYes: { backgroundColor: GELIYOR_ZEMIN, borderColor: Brand.success },
  answerNo: { backgroundColor: GELMIYOR_ZEMIN, borderColor: Brand.danger },
  answerNoOn: { backgroundColor: Brand.danger, borderColor: Brand.danger },
  answerText: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: 13 },
  err: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.danger, marginTop: 6 },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  emptyIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.text, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Brand.line },
  rowTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: 14, color: Brand.yellow },
  rowSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: 2 },
  pill: {
    alignSelf: 'flex-start',
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: Yazi.kucuk,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 6,
  },
  pillOk: { backgroundColor: Brand.yellowSoft, color: Brand.yellow },
  pillWait: { backgroundColor: Brand.surfaceRaised, color: Brand.textMuted },
});
