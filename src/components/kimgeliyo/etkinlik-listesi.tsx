import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { Sayfalayici } from '@/components/kimgeliyo/sayfa-ui';
import { SegmentTabs } from '@/components/kimgeliyo/segment-tabs';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { formatShortDate } from '@/lib/date-utils';
import { errorToMessage } from '@/lib/errors';
import { gecenSure, gelenAdlari } from '@/lib/etkinlik-gruplari';
import { myInvite, needsParola, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { sesCal } from '@/lib/ses';
import { Bosluk, Kose } from '@/constants/olcu';


export type EtkinlikSekmesi = 'siradaki' | 'davetler' | 'gecmis';

export const etkinligiAc = (e: KimGeliyoEvent) => router.push({ pathname: '/etkinlik/[id]', params: { id: e.id } });

/**
 * Ana sayfa ve Etkinlikler ekranının ortak kümeleri.
 * upcoming: düzenlediğim ve "Katılıyorum" dediğim gelecek buluşmalar; invites: yanıtımı bekleyen gelecek davetler;
 * live: başlamış, kapatılmayı bekleyen (yoklama) buluşmalar; siradaki: live + upcoming; past: yeniden eskiye.
 */
export function etkinlikKumeleri(events: readonly KimGeliyoEvent[], me: string | undefined, now: number) {
  const basladi = (e: KimGeliyoEvent) => Date.parse(e.startsAt) <= now;
  const future = events.filter((e) => !basladi(e));
  const upcoming = future.filter((e) => e.myRole === 'owner' || myInvite(e, me)?.rsvp === 'going');
  const invites = future.filter((e) => e.myRole === 'invitee' && myInvite(e, me)?.rsvp !== 'going');
  const live = events.filter((e) => basladi(e) && e.permissions.canClose);
  const past = events.filter(basladi).reverse();
  return { upcoming, invites, live, past, siradaki: [...live, ...upcoming] };
}

/** Bir sayfada gösterilen satır sayısı: ekran kaydırılmaz, fazlası "‹ 1/2 ›" ile sayfalanır. */
const SAYFA_SATIR = 4;

/** Etkinlikler ekranı (yeni-1 tasarımı 7): tek çerçeve sekmeler, satırları ayrılmış liste kartı ve davet şeridi. */
export function EtkinlikSekmeleri({
  events,
  me,
  now,
  respond,
  refreshEvents,
}: {
  events: readonly KimGeliyoEvent[];
  me: string | undefined;
  now: number;
  respond: (eventId: string, rsvp: 'going' | 'notGoing') => Promise<unknown>;
  refreshEvents: () => unknown;
}) {
  const { upcoming, invites, live, past } = etkinlikKumeleri(events, me, now);
  // Başlamış, parolasını girmem beklenen davetler de Sıradaki'de CANLI kart olarak durur.
  const canliListe = [...live, ...events.filter((e) => needsParola(e, now) && !live.includes(e))];
  // Sıradaki: yaklaşan bütün buluşmalar (yanıt bekleyen davetler de satırda durumuyla).
  const gelecek = [...upcoming, ...invites].sort((x, y) => Date.parse(x.startsAt) - Date.parse(y.startsAt));
  const [tab, setTab] = useState<EtkinlikSekmesi>('siradaki');
  const [sayfa, setSayfa] = useState(0);
  const [rsvpErr, setRsvpErr] = useState('');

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

  const liste = tab === 'siradaki' ? gelecek : tab === 'davetler' ? invites : past;
  const sayfaSayisi = Math.max(1, Math.ceil(liste.length / SAYFA_SATIR));
  const s = Math.min(sayfa, sayfaSayisi - 1);
  const gorunen = liste.slice(s * SAYFA_SATIR, s * SAYFA_SATIR + SAYFA_SATIR);
  const serit = tab === 'siradaki' ? invites[0] : undefined;

  return (
    <>
      <SegmentTabs
        testID="etkinlik-sekmeler"
        variant="yeni"
        value={tab}
        onChange={(k) => {
          setTab(k);
          setSayfa(0);
        }}
        options={[
          { key: 'siradaki', label: 'Sıradaki', count: canliListe.length + gelecek.length, testID: 'etkinlik-sekme-siradaki' },
          { key: 'davetler', label: 'Davetler', count: invites.length, nokta: invites.length > 0, testID: 'etkinlik-sekme-davetler' },
          { key: 'gecmis', label: 'Geçmiş', count: past.length, testID: 'etkinlik-sekme-gecmis' },
        ]}
      />

      {tab === 'siradaki' ? canliListe.slice(0, 1).map((e) => <View key={e.id} style={{ marginTop: Bosluk.b14 }}><CanliKart e={e} now={now} /></View>) : null}

      {gorunen.length ? (
        <View style={styles.liste}>
          {gorunen.map((e, i) => (
            <View key={e.id}>
              {i ? <View style={styles.satirCizgi} /> : null}
              <EtkinlikSatiri
                e={e}
                me={me}
                gecmis={tab === 'gecmis'}
                testID={tab === 'siradaki' ? `etkinlik-satir-${e.id}` : tab === 'davetler' ? `etkinlik-davet-${e.id}` : `etkinlik-gecmis-${e.id}`}
              />
            </View>
          ))}
        </View>
      ) : (
        <Text style={[styles.rowSub, { marginTop: Bosluk.b16 }]}>
          {tab === 'siradaki'
            ? 'Sıradaki buluşman yok.'
            : tab === 'davetler'
              ? 'Şimdilik yeni davet yok. Seni takip edenler bir buluşmaya çağırınca burada görünür.'
              : 'Henüz geçmiş buluşman yok.'}
        </Text>
      )}

      <Sayfalayici sayfa={s} toplam={sayfaSayisi} onChange={setSayfa} testID="etkinlik-sayfa" />

      {tab === 'davetler' && invites.length ? (
        <View style={{ gap: Bosluk.b10 }}>
          {gorunen.slice(0, 1).map((e) => (
            <DavetSeridi key={e.id} e={e} me={me} onYanit={(r) => yanitla(e, r)} />
          ))}
        </View>
      ) : null}
      {serit ? <DavetSeridi e={serit} me={me} onYanit={(r) => yanitla(serit, r)} /> : null}
      {rsvpErr ? <Text style={[styles.err, { marginTop: Bosluk.b8 }]}>{rsvpErr}</Text> : null}
    </>
  );
}

/** Liste satırı: sebep ikonu, başlık, kısa tarih; sağda gelen yüzleri + sayı ve durum (Yanıt bekliyor / Düzenliyorsun / Geliyorsun). */
function EtkinlikSatiri({ e, me, gecmis, testID }: { e: KimGeliyoEvent; me: string | undefined; gecmis?: boolean; testID?: string }) {
  const rsvp = myInvite(e, me)?.rsvp;
  const durum = gecmis
    ? e.closedAt
      ? { t: 'Kapandı', c: Brand.yellow }
      : { t: 'Yoklama bekliyor', c: Brand.textMuted }
    : e.myRole === 'owner'
      ? { t: 'Düzenliyorsun', c: Brand.yellow }
      : rsvp === 'going'
        ? { t: 'Geliyorsun', c: Brand.success }
        : rsvp === 'notGoing'
          ? { t: 'Gelmiyorsun', c: Brand.danger }
          : { t: 'Yanıt bekliyor', c: Brand.warning };
  const sayi = gelenler(e).length;
  return (
    <Pressable onPress={() => etkinligiAc(e)} accessibilityRole="button" testID={testID} style={({ pressed }) => [styles.satir, pressed && { opacity: 0.85 }]}>
      <ReasonBadge reason={e.reason} size={40} />
      <View style={{ flex: 1, minWidth: 0, gap: Bosluk.b4 }}>
        <View style={styles.satirIc}>
          <Text style={styles.satirBaslik} numberOfLines={1}>
            {e.title}
          </Text>
          <View style={styles.satirYuzler}>
            <Yuzler e={e} size={20} ust={7} en={3} />
            {sayi ? <Text style={styles.satirSayi}>{sayi}</Text> : null}
          </View>
        </View>
        <View style={styles.satirIc}>
          <Text style={[styles.rowSub, styles.satirAlt]} numberOfLines={1}>
            {formatShortDate(e.startsAt)}
          </Text>
          <View style={styles.durum}>
            <View style={[styles.durumNokta, { backgroundColor: durum.c }]} />
            <Text style={[styles.durumYazi, { color: durum.c }]} numberOfLines={1}>
              {durum.t}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/** Davet şeridi (sarı çerçeve): düzenleyen, kısa tarih · yer ve Gelemem / Geliyorum. */
function DavetSeridi({ e, me, onYanit }: { e: KimGeliyoEvent; me: string | undefined; onYanit: (r: 'going' | 'notGoing') => void }) {
  const hayir = myInvite(e, me)?.rsvp === 'notGoing';
  const ad = (e.owner.full_name || e.owner.username || '').split(' ')[0];
  return (
    <View style={styles.serit} testID={`etkinlik-davet-serit-${e.id}`}>
      <Pressable onPress={() => etkinligiAc(e)} accessibilityRole="button" style={styles.seritUst}>
        <View style={styles.seritYuz}>
          <UyeAvatar person={e.owner} size={36} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.seritBaslik} numberOfLines={1}>
            {ad} seni çağırdı
          </Text>
          <Text style={styles.rowSub} numberOfLines={1}>
            {[e.title, formatShortDate(e.startsAt)].join(' · ')}
          </Text>
        </View>
      </Pressable>
      <View style={styles.answers}>
        <Dugme
          tur="ikinci"
          etiket="Gelemem"
          yukseklik={48}
          accessibilityLabel={`${e.title}: Gelmiyorum`}
          testID={`etkinlik-gelmiyorum-${e.id}`}
          onPress={() => {
            if (!hayir) onYanit('notGoing');
          }}
          style={{ flex: 0.7 }}
        />
        <Dugme
          etiket="Geliyorum"
          yukseklik={48}
          accessibilityLabel={`${e.title}: Geliyorum`}
          testID={`etkinlik-geliyorum-${e.id}`}
          ikon={<Icon name="check" size={18} color={Brand.black} strokeWidth={2.6} />}
          onPress={() => onYanit('going')}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

/** Kısa tarih · yer; istenirse başında düzenleyenin adı. */
function kisaAlt(e: KimGeliyoEvent, sahipli = false) {
  const parcalar = [sahipli ? e.owner.full_name : '', formatShortDate(e.startsAt), e.location?.name ?? ''];
  return parcalar.filter(Boolean).join(' · ');
}

const gelenler = (e: KimGeliyoEvent) => e.invitees.filter((p) => p.rsvp === 'going');

/** Üst üste binen küçük yüzler (en çok 4). */
function Yuzler({ e, size = 26, ust = 6, en = 4 }: { e: KimGeliyoEvent; size?: number; ust?: number; en?: number }) {
  const g = gelenler(e);
  if (!g.length) return null;
  return (
    <View style={{ flexDirection: 'row' }} accessibilityLabel={`${g.length} kişi geliyor`}>
      {g.slice(0, en).map((f, i) => (
        <View key={f.id} style={[styles.face, { borderRadius: size / 2 + 2, marginLeft: i ? -ust : 0 }]}>
          <UyeAvatar person={f} size={size} />
        </View>
      ))}
    </View>
  );
}

/** Başlamış, açık etkinlik (tasarım 21): parlayan CANLI kart; parolası beklenen davetliye "Parolayı gir". */
function CanliKart({ e, now }: { e: KimGeliyoEvent; now: number }) {
  const g = gelenler(e);
  const adlar = g.map((p) => p.full_name.split(' ')[0]).filter(Boolean);
  const geldi = g.filter((p) => p.attended === true).length;
  const parola = needsParola(e, now);
  return (
    <Pressable
      onPress={() => etkinligiAc(e)}
      accessibilityRole="button"
      testID={parola ? 'parola-gir-karti' : `etkinlik-satir-${e.id}`}
      style={({ pressed }) => [styles.live, pressed && { opacity: 0.9 }]}>
      <View style={styles.liveHead}>
        <ReasonBadge reason={e.reason} size={48} />
        <View style={{ flex: 1 }}>
          <View style={styles.liveTagRow}>
            <View style={styles.liveDot} />
            <Text style={styles.liveTag} numberOfLines={1} maxFontSizeMultiplier={1.15}>
              CANLI · {gecenSure(e.startsAt, now)} önce başladı
            </Text>
          </View>
          <Text style={styles.liveTitle} numberOfLines={2}>
            {e.title}
          </Text>
          <Text style={styles.rowSub} numberOfLines={1}>
            {kisaAlt(e)}
          </Text>
        </View>
      </View>
      <View style={styles.divider} />
      <View style={styles.going}>
        <Yuzler e={e} size={32} ust={10} />
        <View style={{ flex: 1 }}>
          <Text style={styles.goingNames} numberOfLines={1}>
            {adlar.length ? gelenAdlari(adlar) : 'Henüz gelen yok'}
          </Text>
          <View style={styles.goingLine}>
            <View style={styles.goingDot} />
            <Text style={styles.goingText} numberOfLines={1}>
              <Text style={{ color: Brand.success, fontFamily: BrandFonts.bodyMedium }}>{geldi} geldi</Text> · {g.length - geldi} bekleniyor
            </Text>
          </View>
        </View>
      </View>
      {parola ? (
        <>
          <Text style={[styles.rowSub, { marginTop: Bosluk.b12 }]}>Etkinlik başladı. Düzenleyenin verdiği parolayı gir.</Text>
          <View style={styles.liveBtn} accessibilityLabel={`${e.title}: parolayı gir`}>
            <Icon name="lock" size={18} color={Brand.black} />
            <Text style={styles.liveBtnText} maxFontSizeMultiplier={1.2}>
              Parolayı gir
            </Text>
            <Icon name="chevron-right" size={20} color={Brand.black} />
          </View>
        </>
      ) : null}
    </Pressable>
  );
}

export function Hap({ text, color, bg, icon }: { text: string; color: string; bg: string; icon?: 'check' }) {
  return (
    <View style={[styles.hap, { borderColor: color, backgroundColor: bg }]}>
      {icon ? <Icon name={icon} size={14} color={color} strokeWidth={2.6} /> : null}
      <Text style={[styles.hapText, { color }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  rowSub: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: 3 },
  face: { borderWidth: 2, borderColor: Brand.surface },
  hap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 24,
    paddingHorizontal: Bosluk.b10,
    borderRadius: Kose.k12,
    borderWidth: 1,
    maxWidth: '62%',
  },
  hapText: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk },
  // CANLI kart: ana sayfadaki parlayan kart.
  live: {
    padding: Bosluk.b18,
    borderRadius: Kose.k16,
    borderWidth: 2,
    borderColor: Brand.yellow,
    backgroundColor: Brand.surface,
    boxShadow: `0 0 18px 2px ${Brand.yellowA35}`,
  },
  liveHead: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  liveTagRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6 },
  liveDot: { width: 8, height: 8, borderRadius: Kose.k4, backgroundColor: Brand.danger },
  liveTag: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 0.8, color: Brand.danger },
  liveTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text, marginTop: Bosluk.b2 },
  divider: { height: 1, backgroundColor: Brand.line, marginTop: Bosluk.b14 },
  going: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, marginTop: Bosluk.b12 },
  goingNames: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.text },
  goingLine: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b4, marginTop: Bosluk.b2 },
  goingDot: { width: 6, height: 6, borderRadius: Kose.k4, backgroundColor: Brand.success },
  goingText: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  liveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b8,
    minHeight: 46,
    marginTop: Bosluk.b12,
    borderRadius: Kose.k12,
    backgroundColor: Brand.yellow,
  },
  liveBtnText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.black },
  // Yeni-1 (tasarım 7): liste kartı, satırlar, sayfalar ve davet şeridi.
  liste: { marginTop: Bosluk.b14, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.surface, overflow: 'hidden' },
  satirCizgi: { height: 1, backgroundColor: Brand.line, marginHorizontal: Bosluk.b14 },
  satir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, paddingHorizontal: Bosluk.b14, minHeight: 64, paddingVertical: Bosluk.b10 },
  satirBaslik: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  satirIc: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8 },
  satirAlt: { flex: 1, marginTop: 0 },
  satirYuzler: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6 },
  satirSayi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  durum: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  durumNokta: { width: 7, height: 7, borderRadius: Kose.k4 },
  durumYazi: { flexShrink: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk },
  serit: { marginTop: Bosluk.b14, padding: Bosluk.b16, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.yellowA55, backgroundColor: Brand.surface },
  seritUst: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  seritYuz: { borderRadius: Kose.k20, borderWidth: 1.5, borderColor: Brand.yellow },
  seritBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  // Davetler: hızlı yanıt düğmeleri.
  answers: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b12 },
  err: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.danger },
});
