import { router } from 'expo-router';
import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { SegmentTabs } from '@/components/kimgeliyo/segment-tabs';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { formatEventDate, formatShortDate } from '@/lib/date-utils';
import { errorToMessage } from '@/lib/errors';
import { grupla } from '@/lib/etkinlik-gruplari';
import { myInvite, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { sesCal } from '@/lib/ses';

/** Davet satırındaki hızlı yanıt düğmelerinin ve hapların zeminleri (tasarım 15/17). */
const GELIYOR_ZEMIN = '#1F3324';
const GELMIYOR_ZEMIN = '#3B2420';
const SARI_ZEMIN = '#3A3020';
const DAVET_CERCEVE = '#5A4A2A';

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

/** Etkinlikler ekranı (tasarım 17): Sıradaki / Davetler / Geçmiş kutu sekmeleri ve listeleri. */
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
  const { siradaki, invites, live, past } = etkinlikKumeleri(events, me, now);
  const [tab, setTab] = useState<EtkinlikSekmesi>('siradaki');
  const [rsvpErr, setRsvpErr] = useState('');
  const canli = new Set(live.map((e) => e.id));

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
          {siradaki.length ? (
            grupla(siradaki, (e) => e.startsAt, now).map((g) => (
              <View key={g.key} testID={`etkinlik-grup-${g.key}`}>
                <Text style={styles.group} maxFontSizeMultiplier={1.15}>
                  {g.label}
                </Text>
                {g.items.map((e, i) => (
                  <Fragment key={e.id}>
                    {i ? <View style={styles.sep} /> : null}
                    <SiradakiSatir e={e} me={me} live={canli.has(e.id)} />
                  </Fragment>
                ))}
              </View>
            ))
          ) : (
            <Text style={[styles.rowSub, { marginTop: 14 }]}>Sıradaki buluşman yok.</Text>
          )}
          {invites.length ? (
            <View style={styles.inviteCard} testID="etkinlik-davet-karti">
              <View style={styles.inviteIcon}>
                <Icon name="bell-ring" size={22} color={Brand.yellow} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inviteTitle} numberOfLines={1}>
                  {invites.length} davet yanıtını bekliyor
                </Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {invites.map((e) => e.title).join(' · ')}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  sesCal('sekme_gecis');
                  setTab('davetler');
                }}
                hitSlop={8}
                accessibilityRole="button"
                testID="etkinlik-davetlere-git"
                style={({ pressed }) => [styles.inviteLink, pressed && { opacity: 0.7 }]}>
                <Text style={styles.inviteLinkText} maxFontSizeMultiplier={1.2}>
                  Davetler
                </Text>
                <Icon name="chevron-right" size={18} color={Brand.yellow} />
              </Pressable>
            </View>
          ) : null}
        </>
      ) : null}

      {tab === 'davetler' ? (
        invites.length ? (
          <>
            {rsvpErr ? <Text style={styles.err}>{rsvpErr}</Text> : null}
            {invites.map((e) => {
              const hayir = myInvite(e, me)?.rsvp === 'notGoing';
              return (
                <EventRow key={e.id} e={e} onPress={() => etkinligiAc(e)} sub={subline(e)}>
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
                </EventRow>
              );
            })}
          </>
        ) : (
          <Text style={[styles.rowSub, { marginTop: 14 }]}>Şimdilik yeni davet yok. Seni takip edenler bir buluşmaya çağırınca burada görünür.</Text>
        )
      ) : null}

      {tab === 'gecmis' ? (
        past.length ? (
          past.map((e) => (
            <EventRow
              key={e.id}
              e={e}
              onPress={() => etkinligiAc(e)}
              sub={subline(e)}
              pill={e.closedAt ? `Kapandı · ${e.comments.length} yorum` : 'Yoklama bekliyor'}
              ok={!!e.closedAt}
            />
          ))
        ) : (
          <Text style={[styles.rowSub, { marginTop: 14 }]}>Henüz geçmiş buluşman yok.</Text>
        )
      ) : null}
    </>
  );
}

/** Tarih; başkasının etkinliğinde düzenleyenin adıyla. */
function subline(e: KimGeliyoEvent) {
  return e.myRole === 'owner' ? formatEventDate(e.startsAt) : `${e.owner.full_name} · ${formatEventDate(e.startsAt)}`;
}

/** Sıradaki satırı (tasarım 17): sarı başlık, kısa tarih · yer, sağda durum hapı. */
function SiradakiSatir({ e, me, live }: { e: KimGeliyoEvent; me: string | undefined; live: boolean }) {
  const yer = e.location?.name;
  return (
    <Pressable
      onPress={() => etkinligiAc(e)}
      accessibilityRole="button"
      testID={`etkinlik-satir-${e.id}`}
      style={({ pressed }) => [styles.srow, pressed && { opacity: 0.7 }]}>
      <ReasonBadge reason={e.reason} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {e.title}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {formatShortDate(e.startsAt)}
          {yer ? ` · ${yer}` : ''}
        </Text>
      </View>
      <DurumHapi e={e} me={me} live={live} />
    </Pressable>
  );
}

function DurumHapi({ e, me, live }: { e: KimGeliyoEvent; me: string | undefined; live: boolean }) {
  if (live) {
    return (
      <View style={[styles.hap, { borderColor: Brand.danger, backgroundColor: GELMIYOR_ZEMIN }]}>
        <View style={styles.hapDot} />
        <Text style={[styles.hapText, { color: Brand.danger }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          Canlı
        </Text>
      </View>
    );
  }
  if (e.myRole === 'owner') {
    return (
      <View style={[styles.hap, { borderColor: Brand.yellow, backgroundColor: SARI_ZEMIN }]}>
        <Text style={[styles.hapText, { color: Brand.yellow }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {e.counts.going} geliyor
        </Text>
      </View>
    );
  }
  if (myInvite(e, me)?.rsvp === 'going') {
    return (
      <View style={[styles.hap, { borderColor: Brand.success, backgroundColor: GELIYOR_ZEMIN }]}>
        <Icon name="check" size={14} color={Brand.success} strokeWidth={2.6} />
        <Text style={[styles.hapText, { color: Brand.success }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          Katılıyorum
        </Text>
      </View>
    );
  }
  return null;
}

function EventRow({
  e,
  sub,
  pill,
  ok,
  onPress,
  children,
}: {
  e: KimGeliyoEvent;
  sub: string;
  pill?: string;
  ok?: boolean;
  onPress?: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <ReasonBadge reason={e.reason} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {e.title}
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
  // Sıradaki kümeleri ve satırları (Doktor seçti, 15 Ara 2026: tasarim/ana-sayfa/17-etkinlikler-sekmeli.png).
  group: { fontFamily: BrandFonts.bodySemiBold, fontSize: 11, letterSpacing: 1.1, color: Brand.textMuted, marginTop: 18, marginBottom: 2 },
  srow: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 10 },
  sep: { height: 1, backgroundColor: Brand.line, marginLeft: 57 },
  hap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 26,
    paddingHorizontal: 10,
    borderRadius: 13,
    borderWidth: 1,
    maxWidth: '45%',
  },
  hapDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Brand.danger },
  hapText: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: 12 },
  inviteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    marginTop: 22,
    padding: 10,
    paddingRight: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: DAVET_CERCEVE,
    backgroundColor: Brand.surface,
  },
  inviteIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: SARI_ZEMIN, alignItems: 'center', justifyContent: 'center' },
  inviteTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: 14, color: Brand.text },
  inviteLink: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 },
  inviteLinkText: { fontFamily: BrandFonts.bodySemiBold, fontSize: 13, color: Brand.yellow },
  // Davetler ve Geçmiş (tasarım 15'ten taşındı).
  answers: { flexDirection: 'row', gap: 10, marginTop: 10 },
  answer: { flex: 1, minHeight: 40, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 6 },
  answerYes: { backgroundColor: GELIYOR_ZEMIN, borderColor: Brand.success },
  answerNo: { backgroundColor: GELMIYOR_ZEMIN, borderColor: Brand.danger },
  answerNoOn: { backgroundColor: Brand.danger, borderColor: Brand.danger },
  answerText: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: 13 },
  err: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.danger, marginTop: 10 },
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
