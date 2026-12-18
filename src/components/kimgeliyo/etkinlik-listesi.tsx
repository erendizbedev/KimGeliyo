import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { BolumBasligi } from '@/components/kimgeliyo/sayfa-ui';
import { SegmentTabs } from '@/components/kimgeliyo/segment-tabs';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useArtimliListe } from '@/hooks/use-artimli-liste';
import { formatShortDate } from '@/lib/date-utils';
import { errorToMessage } from '@/lib/errors';
import { gecenSure, gelenAdlari, grupla } from '@/lib/etkinlik-gruplari';
import { myInvite, needsParola, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { sesCal } from '@/lib/ses';
import { Bosluk, Kose } from '@/constants/olcu';

/** Hızlı yanıt düğmelerinin ve hapların zeminleri (tasarım 15/21). */
const GELIYOR_ZEMIN = Brand.successSurface;
const GELMIYOR_ZEMIN = Brand.coralSurface;
const SARI_ZEMIN = Brand.yellowSurface;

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

/** Etkinlikler ekranı (tasarım 21, ana sayfa dili): kutu sekmeler, davet satırı, kümeler ve büyük kartlar. */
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
  const siradaki = [...canliListe, ...upcoming];
  const [tab, setTab] = useState<EtkinlikSekmesi>('siradaki');
  const [rsvpErr, setRsvpErr] = useState('');
  const canli = new Set(canliListe.map((e) => e.id));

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
    <>
      <SegmentTabs
        testID="etkinlik-sekmeler"
        variant="kutu"
        value={tab}
        onChange={setTab}
        options={[
          { key: 'siradaki', label: 'Sıradaki', count: siradaki.length, testID: 'etkinlik-sekme-siradaki' },
          { key: 'davetler', label: 'Davetler', count: invites.length, testID: 'etkinlik-sekme-davetler' },
          { key: 'gecmis', label: 'Geçmiş', count: past.length, testID: 'etkinlik-sekme-gecmis' },
        ]}
      />

      {tab === 'siradaki' ? (
        <>
          {invites.length ? (
            <Pressable
              onPress={() => {
                sesCal('sekme_gecis');
                setTab('davetler');
              }}
              accessibilityRole="button"
              testID="etkinlik-davetlere-git"
              style={({ pressed }) => [styles.invite, pressed && { opacity: 0.85 }]}>
              <View style={styles.inviteIcon}>
                <Icon name="bell-ring" size={22} color={Brand.yellow} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inviteTitle} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                  {invites.length} davet yanıtını bekliyor
                </Text>
                <View style={styles.inviteLine}>
                  <View style={styles.inviteDot} />
                  <Text style={styles.inviteSub} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                    <Text style={styles.inviteSubOn}>{invites[0].title}</Text>
                    {invites.length > 1 ? ` · ${invites.slice(1).map((e) => e.title).join(' · ')}` : ''}
                  </Text>
                </View>
              </View>
              <Icon name="chevron-right" size={20} color={Brand.textMuted} />
            </Pressable>
          ) : null}
          {siradaki.length ? (
            grupla(siradaki, (e) => e.startsAt, now).map((g) => (
              <View key={g.key} testID={`etkinlik-grup-${g.key}`}>
                <BolumBasligi>{g.label}</BolumBasligi>
                <View style={styles.cards}>
                  {g.items.map((e) =>
                    canli.has(e.id) ? (
                      <CanliKart key={e.id} e={e} now={now} />
                    ) : (
                      <EtkinlikKarti key={e.id} e={e} sub={kisaAlt(e)} testID={`etkinlik-satir-${e.id}`}>
                        <View style={styles.statusRow}>
                          <DurumHapi e={e} me={me} />
                          <Yuzler e={e} />
                        </View>
                      </EtkinlikKarti>
                    ),
                  )}
                </View>
              </View>
            ))
          ) : (
            <Text style={[styles.rowSub, { marginTop: Bosluk.b14 }]}>Sıradaki buluşman yok.</Text>
          )}
        </>
      ) : null}

      {tab === 'davetler' ? (
        invites.length ? (
          <View style={[styles.cards, { marginTop: Bosluk.b14 }]}>
            {rsvpErr ? <Text style={styles.err}>{rsvpErr}</Text> : null}
            {invites.map((e) => {
              const hayir = myInvite(e, me)?.rsvp === 'notGoing';
              return (
                <EtkinlikKarti key={e.id} e={e} sub={kisaAlt(e, true)} testID={`etkinlik-davet-${e.id}`}>
                  <View style={styles.answers}>
                    <Pressable
                      onPress={() => yanitla(e, 'going')}
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityLabel={`${e.title}: Geliyorum`}
                      testID={`etkinlik-geliyorum-${e.id}`}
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
                      testID={`etkinlik-gelmiyorum-${e.id}`}
                      style={({ pressed }) => [styles.answer, hayir ? styles.answerNoOn : styles.answerNo, pressed && { opacity: 0.8 }]}>
                      <Icon name="x" size={18} color={hayir ? Brand.black : Brand.danger} strokeWidth={2.4} />
                      <Text style={[styles.answerText, { color: hayir ? Brand.black : Brand.danger }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                        Gelmiyorum
                      </Text>
                    </Pressable>
                  </View>
                </EtkinlikKarti>
              );
            })}
          </View>
        ) : (
          <Text style={[styles.rowSub, { marginTop: Bosluk.b14 }]}>Şimdilik yeni davet yok. Seni takip edenler bir buluşmaya çağırınca burada görünür.</Text>
        )
      ) : null}

      {tab === 'gecmis' ? (
        past.length ? (
          <GecmisListesi past={past} />
        ) : (
          <Text style={[styles.rowSub, { marginTop: Bosluk.b14 }]}>Henüz geçmiş buluşman yok.</Text>
        )
      ) : null}
    </>
  );
}

/** Geçmiş sekmesi: liste uzun olabilir, sayfa sonuna yaklaştıkça parça parça çizilir (görünüm aynı). */
function GecmisListesi({ past }: { past: readonly KimGeliyoEvent[] }) {
  const gorunen = useArtimliListe(past);
  return (
    <View style={[styles.cards, { marginTop: Bosluk.b14 }]}>
      {gorunen.map((e) => (
        <EtkinlikKarti key={e.id} e={e} sub={kisaAlt(e, e.myRole !== 'owner')} testID={`etkinlik-gecmis-${e.id}`}>
          <View style={styles.statusRow}>
            <Hap
              text={e.closedAt ? `Kapandı · ${e.comments.length} yorum` : 'Yoklama bekliyor'}
              color={e.closedAt ? Brand.yellow : Brand.textMuted}
              bg={e.closedAt ? SARI_ZEMIN : Brand.surfaceRaised}
            />
            <Yuzler e={e} />
          </View>
        </EtkinlikKarti>
      ))}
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
function Yuzler({ e, size = 26, ust = 6 }: { e: KimGeliyoEvent; size?: number; ust?: number }) {
  const g = gelenler(e);
  if (!g.length) return null;
  return (
    <View style={{ flexDirection: 'row' }} accessibilityLabel={`${g.length} kişi geliyor`}>
      {g.slice(0, 4).map((f, i) => (
        <View key={f.id} style={[styles.face, { borderRadius: size / 2 + 2, marginLeft: i ? -ust : 0 }]}>
          <UyeAvatar person={f} size={size} />
        </View>
      ))}
    </View>
  );
}

/** Büyük kart (tasarım 21): solda sebep rozeti, sarı başlık, kısa tarih, altında durum/yanıt. */
function EtkinlikKarti({ e, sub, testID, children }: { e: KimGeliyoEvent; sub: string; testID?: string; children?: ReactNode }) {
  return (
    <Pressable
      onPress={() => etkinligiAc(e)}
      accessibilityRole="button"
      testID={testID}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      <ReasonBadge reason={e.reason} size={48} />
      <View style={{ flex: 1 }}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {e.title}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {sub}
        </Text>
        {children}
      </View>
    </Pressable>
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

function DurumHapi({ e, me }: { e: KimGeliyoEvent; me: string | undefined }) {
  if (e.myRole === 'owner') return <Hap text={`${e.counts.going} geliyor`} color={Brand.yellow} bg={SARI_ZEMIN} />;
  if (myInvite(e, me)?.rsvp === 'going') return <Hap text="Katılıyorum" color={Brand.success} bg={GELIYOR_ZEMIN} icon="check" />;
  return null;
}

const styles = StyleSheet.create({
  // Doktor seçti, 15 Ara 2026: tasarim/etkinlikler/21-etkinlikler-ana-sayfa-dili.png (ana sayfanın dili).
  cards: { gap: Bosluk.b10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b14,
    padding: Bosluk.b16,
    borderRadius: Kose.k16,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  cardTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, lineHeight: 21, color: Brand.yellow },
  rowSub: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: 3 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, marginTop: Bosluk.b10 },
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
  // Davet satırı: ana sayfadaki "Tüm etkinlikler" satırıyla aynı.
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    marginTop: Bosluk.b14,
    padding: Bosluk.b12,
    paddingRight: Bosluk.b14,
    borderRadius: Kose.k16,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  inviteIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  inviteTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  inviteLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: Bosluk.b4 },
  inviteDot: { width: 6, height: 6, borderRadius: Kose.k4, backgroundColor: Brand.yellow },
  inviteSub: { flexShrink: 1, fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  inviteSubOn: { fontFamily: BrandFonts.bodyMedium, color: Brand.yellow },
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
  // Davetler: hızlı yanıt düğmeleri.
  answers: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b10 },
  answer: { flex: 1, minHeight: 40, borderRadius: Kose.k12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b6, paddingHorizontal: Bosluk.b6 },
  answerYes: { backgroundColor: GELIYOR_ZEMIN, borderColor: Brand.success },
  answerNo: { backgroundColor: GELMIYOR_ZEMIN, borderColor: Brand.danger },
  answerNoOn: { backgroundColor: Brand.danger, borderColor: Brand.danger },
  answerText: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk },
  err: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.danger },
});
