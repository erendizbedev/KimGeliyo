import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Body, brandStyles, H2, Label, Screen } from '@/components/drawer/brand-ui';
import { Countdown } from '@/components/kimgeliyo/countdown';
import { EventComments, Reactions } from '@/components/kimgeliyo/event-comments';
import { OrganizerSummarySheet, StoryCard } from '@/components/kimgeliyo/event-extras';
import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { InviteCard } from '@/components/kimgeliyo/invite-card';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { ParolaGirKarti } from '@/components/kimgeliyo/parola';
import { openPerson } from '@/components/kimgeliyo/person';
import { ShareBar } from '@/components/kimgeliyo/share-bar';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { formatEventDate } from '@/lib/date-utils';
import { organizerPoints, reasonPoints, type OrganizerSummary } from '@/lib/event-points';
import { findReason } from '@/lib/event-reasons';
import { errorToMessage } from '@/lib/errors';
import { cardShareText, findCard } from '@/lib/invite-cards';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import {
  eventToShow,
  inviteMessage,
  mapsUrl,
  MAX_EXCUSE,
  myInvite,
  needsParola,
  REACTION_KINDS,
  type Attendee,
  type Invitee,
  type KimGeliyoEvent,
} from '@/lib/kimgeliyo-service';
import { etkinlikBaglantisi } from '@/lib/paylasim-baglantisi';
import { sesCal, type SesAdi } from '@/lib/ses';
import { attendeeDelta, SCORE_RULES } from '@/lib/social-score';
import { Bosluk, Kose } from '@/constants/olcu';

/** event: ekranın sunucudan okuduğu hâli (liste okunamasa da etkinlik açık kalır). */
type Load = { id: string; status: 'loading' | 'ready' | 'missing' | 'error'; error: string; event?: KimGeliyoEvent };

export default function EventDetailScreen() {
  const { id, yeni } = useLocalSearchParams<{ id: string; yeni?: string }>();
  const { profile, session } = useAuth();
  const { events, loadEvent, respond, setAttendance, deleteEvent, closeEvent, addComment, deleteComment, toggleReaction, submitParola } = useKimGeliyo();
  const now = useNow();
  const [excuseOpen, setExcuseOpen] = useState(false);
  const [excuse, setExcuse] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [err, setErr] = useState('');
  const [cardFor, setCardFor] = useState<string | null>(null);
  const [pickFor, setPickFor] = useState<string | null>(null);
  const [summary, setSummary] = useState<{ s: OrganizerSummary; came: number } | null>(null);
  const [load, setLoad] = useState<Load>({ id: '', status: 'loading', error: '' });

  // Ekran her açıldığında etkinlik sunucudan okunur (yanıtlar, yoklama, yorumlar güncel gelsin).
  const reload = useCallback(async () => {
    if (!id) return;
    setLoad((l) => ({ id, status: l.id === id && l.status === 'ready' ? 'ready' : 'loading', error: '', event: l.id === id ? l.event : undefined }));
    try {
      const event = await loadEvent(id);
      setLoad({ id, status: 'ready', error: '', event });
    } catch (e) {
      const missing = (e as { code?: string }).code === 'event_not_found';
      setLoad({ id, status: missing ? 'missing' : 'error', error: missing ? '' : errorToMessage(e, 'Etkinlik yüklenemedi.') });
    }
  }, [id, loadEvent]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const current = load.id === id ? load : { id, status: 'loading' as const, error: '' };
  const ev = current.status === 'ready' ? eventToShow(events, id, current.event) : undefined;

  if (!ev) {
    return (
      <Screen header={<AppHeader />}>
        {current.status === 'error' ? (
          <LoadError message={current.error} onRetry={reload} testID="etkinlik-hata" />
        ) : (
          <Body>{current.status === 'loading' ? 'Yükleniyor…' : 'Bu etkinlik bulunamadı. Silinmiş olabilir.'}</Body>
        )}
      </Screen>
    );
  }

  const reason = findReason(ev.reason);
  const isOwner = ev.myRole === 'owner';
  const myName = profile?.full_name || profile?.username || '';
  const organizer = isOwner ? myName : ev.owner.full_name;
  const started = Date.parse(ev.startsAt) <= now;
  const closed = !!ev.closedAt;
  const me = session?.userId ?? '';
  const perms = ev.permissions;
  const mine = myInvite(ev, me);
  const people = ev.invitees;
  const going = people.filter((p) => p.rsvp === 'going');
  const pick = people.find((p) => p.id === pickFor);
  const absent = going.filter((p) => p.attended === false).length;
  const card = findCard(ev.inviteCardId);
  // Sahip her davetlinin kartına bakabilir; davetli kendi kartını görür.
  const cardGuest: Pick<Invitee, 'full_name'> | undefined = isOwner ? (people.find((p) => p.id === cardFor) ?? people[0]) : { full_name: myName };
  const closeLabel = !going.length ? 'Etkinliği kapat' : absent ? `Etkinliği kapat · ${absent} kişi gelmedi` : 'Herkes geldi · Etkinliği kapat';
  const supportCount = REACTION_KINDS.reduce((n, k) => n + ev.reactions[k].count, 0);
  const cardText = {
    guestName: cardGuest?.full_name.split(' ')[0] ?? 'Davetli',
    hostName: organizer,
    title: ev.title,
    when: formatEventDate(ev.startsAt),
    place: ev.location ? [ev.location.name, ev.location.address].filter(Boolean).join(', ') : '',
  };

  /** İşlem başarılı olunca `ses` çalar; hata olursa hata sesi ve mesaj. */
  const fail = (e: unknown) => {
    setErr(errorToMessage(e, 'Kaydedilemedi.'));
    sesCal('hata');
  };
  const run = (p: Promise<void>, ses?: SesAdi) => {
    setErr('');
    p.then(() => {
      if (ses) sesCal(ses);
    }).catch(fail);
  };

  return (
    <Screen header={<AppHeader />}>
      <View style={[brandStyles.card, { gap: Bosluk.b4 }]}>
        <View style={styles.headRow}>
          <ReasonBadge reason={ev.reason} size={52} />
          <View style={{ flex: 1 }}>
            <Label>{reason?.label ?? 'Buluşma'}</Label>
            <Text style={styles.title}>{ev.title}</Text>
          </View>
        </View>
        {!isOwner ? (
          <Pressable onPress={() => openPerson(ev.owner.id)} accessibilityRole="button" accessibilityLabel={`Düzenleyen: ${ev.owner.full_name}. Profili aç`}>
            <View style={styles.info}>
              <UyeAvatar person={ev.owner} size={22} />
              <Text style={styles.infoText}>Düzenleyen: {ev.owner.full_name}</Text>
            </View>
          </Pressable>
        ) : null}
        <InfoLine icon="calendar-days" text={formatEventDate(ev.startsAt)} />
        {ev.location ? (
          <Pressable onPress={() => Linking.openURL(mapsUrl(ev.location!))} accessibilityRole="link">
            <InfoLine icon="map-pin" text={[ev.location.name, ev.location.address].filter(Boolean).join(' · ')} link />
          </Pressable>
        ) : null}
        {isOwner && ev.hasParola ? <InfoLine icon="lock" text="Parola açık" /> : null}
        {!started ? (
          <Countdown target={Date.parse(ev.startsAt)} now={now} />
        ) : closed ? (
          <Text style={styles.done}>Etkinlik kapandı. Puanlar işlendi.</Text>
        ) : isOwner ? (
          <Text style={styles.done}>Etkinlik başladı. Kim geldi? Gelmeyenleri işaretle, sonra kapat.</Text>
        ) : (
          <Text style={styles.done}>Etkinlik başladı. Yoklamayı düzenleyen alacak.</Text>
        )}
      </View>
      {!closed ? <StoryCard reason={ev.reason} seed={me + ev.id} /> : null}
      <OrganizerSummarySheet summary={summary?.s ?? null} came={summary?.came ?? 0} onClose={() => setSummary(null)} />

      {!isOwner && mine ? (
        <View style={styles.myBox} testID="benim-yanitim">
          <Text style={styles.closeTitle}>{myAnswerTitle(mine, closed)}</Text>
          {mine.rsvp === 'notGoing' && mine.excuse ? <Text style={styles.closeText}>Mazeretin: {mine.excuse}</Text> : null}
          {perms.canRsvp ? (
            <>
              <Text style={styles.closeText}>
                {mine.rsvp === 'pending' ? 'Gelecek misin? Yanıtın düzenleyene bildirim olarak gider.' : 'Yanıtını etkinlik kapanana kadar değiştirebilirsin.'}
              </Text>
              <View style={styles.chips}>
                <Chip
                  label="Katılıyorum"
                  on={mine.rsvp === 'going'}
                  testID="yanit-katiliyorum"
                  onPress={() => {
                    if (mine.rsvp !== 'going') run(respond(ev.id, 'going'), 'isaret_geliyor');
                  }}
                />
                <Chip
                  label="Katılamıyorum"
                  danger
                  on={mine.rsvp === 'notGoing'}
                  testID="yanit-katilamiyorum"
                  onPress={() => {
                    setExcuse(mine.excuse ?? '');
                    setExcuseOpen(true);
                  }}
                />
              </View>
            </>
          ) : null}
        </View>
      ) : null}
      {!isOwner && err ? <Text style={styles.err}>{err}</Text> : null}
      {!isOwner && mine && (needsParola(ev, now) || (ev.hasParola && ev.myParolaOk && !closed)) ? (
        <ParolaGirKarti
          tamam={ev.myParolaOk}
          onGonder={async (p) => {
            await submitParola(ev.id, p);
            sesCal('isaret_geliyor');
          }}
        />
      ) : null}

      {card && cardGuest ? (
        <>
          <H2>Davet kartı</H2>
          {isOwner ? (
            <>
              <Body style={{ fontSize: Yazi.metin, lineHeight: 20, marginBottom: Bosluk.b10 }}>Her davetliye kendi adıyla gider. Kimin kartını görmek istersin?</Body>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: Bosluk.b8, paddingBottom: Bosluk.b12 }}>
                {people.map((p) => (
                  <Chip key={p.id} label={p.full_name.split(' ')[0]} on={p === cardGuest} onPress={() => setCardFor(p.id)} />
                ))}
              </ScrollView>
            </>
          ) : null}
          <InviteCard template={card} text={cardText} />
        </>
      ) : null}

      {ev.details ? (
        <>
          <H2>Detay</H2>
          <Body>{ev.details}</Body>
        </>
      ) : null}
      {ev.notes ? (
        <>
          <H2>Notlar</H2>
          <Body>{ev.notes}</Body>
        </>
      ) : null}

      <H2>Destekle</H2>
      <Body style={{ fontSize: Yazi.metin, lineHeight: 20 }}>{supportText(supportCount, REACTION_KINDS.length)}</Body>
      <View style={{ marginTop: Bosluk.b10 }}>
        <Reactions summary={ev.reactions} big showUsers={isOwner} disabled={!perms.canSupport} onPress={(k) => run(toggleReaction(ev.id, k))} />
      </View>

      {isOwner ? (
        <>
          <View style={[styles.notice, yeni ? styles.noticeNew : null]} accessibilityLiveRegion="polite">
            <View style={styles.noticeIcon}>
              <Icon name="check" size={16} strokeWidth={3} color={Brand.black} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.noticeTitle} numberOfLines={1}>
                {people.length} kişiye davet gitti
              </Text>
              <Text style={styles.noticeText} numberOfLines={1}>
                Yanıtlarını kendileri verir · aşağıda
              </Text>
            </View>
            <View style={styles.noticeAvatars}>
              {people.slice(0, 3).map((p, i) => (
                <View key={p.id} style={[styles.noticeAv, i > 0 && { marginLeft: -8 }]}>
                  <UyeAvatar person={p} size={26} />
                </View>
              ))}
            </View>
          </View>
          <ShareBar
            message={[card ? cardShareText(card, cardText) : '', inviteMessage(ev, organizer, formatEventDate(ev.startsAt), etkinlikBaglantisi(ev.id))]
              .filter(Boolean)
              .join('\n\n')}
          />
          {err ? <Text style={styles.err}>{err}</Text> : null}
        </>
      ) : null}

      <RsvpBar counts={ev.counts} />
      <View style={styles.grid}>
        {people.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => (isOwner ? setPickFor(p.id) : openPerson(p.id))}
            accessibilityRole="button"
            accessibilityLabel={`${p.full_name.split(' ')[0]}, ${rsvpLabel(p)}`}
            style={styles.cell}>
            <View style={styles.avWrap}>
              <UyeAvatar person={p} size={64} />
              <StatusDot rsvp={p.rsvp} />
            </View>
            <Text style={styles.cellName} numberOfLines={1}>
              {p.id === me ? 'Sen' : p.full_name.split(' ')[0]}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.gridNote}>
        {isOwner ? (perms.canMarkAttendance ? 'Kişiye dokun: yanıtını gör, geldi/gelmedi işaretle' : 'Kişiye dokun, yanıtını gör') : 'Kişiye dokun, profilini aç'}
      </Text>

      {perms.canClose ? (
        <View style={styles.closeBox}>
          <Text style={styles.closeTitle}>Yoklamayı bitir</Text>
          <Text style={styles.closeText}>
            Gelmeyenleri &quot;Gelmedi&quot; diye işaretle. İşaretlemediğin herkes geldi sayılır. Kapatınca sosyal puanlar işlenir.
          </Text>
          <Dugme
            etiket={closeLabel}
            onPress={() => setConfirmClose(true)}
            ikon={<Icon name="circle-check" size={20} color={Brand.black} />}
            style={{ marginTop: Bosluk.b4 }}
          />
        </View>
      ) : null}

      {closed ? (
        <EventComments
          ev={ev}
          me={me}
          myName={myName}
          onReact={(k, cid) => toggleReaction(ev.id, k, cid)}
          onComment={(t) => addComment(ev.id, t)}
          onDelete={(cid) => deleteComment(ev.id, cid)}
          onError={fail}
        />
      ) : null}
      {closed && err ? <Text style={styles.err}>{err}</Text> : null}

      <H2>Sosyal puan</H2>
      <View style={styles.scores}>
        <ScoreCard n={signed(reasonPoints(ev.reason))} label="Sözünü tutan (rozetle x2'ye kadar)" good />
        <ScoreCard n={signed(SCORE_RULES.brokePromise)} label={'"Katılıyorum" deyip gelmeyen'} />
        <ScoreCard n={signed(SCORE_RULES.declinedNoExcuse)} label={'Mazeretsiz "katılmıyorum"'} />
      </View>
      <Text style={styles.gridNote}>Puanlar organizatör etkinliği kapatınca işlenir.</Text>

      {perms.canDelete ? (
        <Dugme
          etiket="Etkinliği sil"
          tur="tehlike"
          onPress={() => setConfirmDelete(true)}
          ikon={<Icon name="trash-2" size={18} color={Brand.black} />}
          style={{ marginTop: Bosluk.b28 }}
        />
      ) : null}

      <Sheet visible={!!pick && isOwner} title={pick?.full_name ?? ''} onClose={() => setPickFor(null)}>
        {pick ? (
          <View style={{ paddingHorizontal: Bosluk.b20, gap: Bosluk.b8 }}>
            <Body style={{ fontSize: Yazi.metin }}>Yanıtı: {answerLabel(pick)}</Body>
            {pick.rsvp === 'notGoing' && pick.excuse ? <Body style={{ fontSize: Yazi.metin }}>Mazeret: {pick.excuse}</Body> : null}
            {started && pick.rsvp === 'going' ? <Body style={{ fontSize: Yazi.metin }}>{attendanceText(pick, closed, ev.reason)}</Body> : null}
            {perms.canMarkAttendance && pick.rsvp === 'going' ? (
              <View style={styles.chips}>
                <Chip
                  label="Geldi"
                  on={pick.attended === true}
                  onPress={() => {
                    run(setAttendance(ev.id, pick.id, pick.attended === true ? null : true));
                    setPickFor(null);
                  }}
                />
                <Chip
                  label="Gelmedi"
                  danger
                  on={pick.attended === false}
                  onPress={() => {
                    run(setAttendance(ev.id, pick.id, pick.attended === false ? null : false));
                    setPickFor(null);
                  }}
                />
              </View>
            ) : null}
            <View style={styles.chips}>
              <Chip
                label="Profili aç"
                onPress={() => {
                  setPickFor(null);
                  openPerson(pick.id);
                }}
              />
            </View>
          </View>
        ) : null}
      </Sheet>

      <Sheet
        visible={excuseOpen}
        title="Mazeretin ne?"
        onClose={() => setExcuseOpen(false)}
        footer={
          <SheetButton
            label="Katılamıyorum de"
            onPress={() => {
              run(respond(ev.id, 'notGoing', excuse), 'isaret_gelmiyor');
              setExcuseOpen(false);
            }}
          />
        }>
        <View style={{ paddingHorizontal: Bosluk.b20, gap: Bosluk.b8 }}>
          <Body style={{ fontSize: Yazi.metin }}>Mazeret isteğe bağlı; yalnızca düzenleyen görür. Mazeretsiz ret {SCORE_RULES.declinedNoExcuse} puan.</Body>
          <TextInput
            value={excuse}
            onChangeText={setExcuse}
            placeholder="Örn. O gün şehir dışındayım"
            placeholderTextColor={Brand.textMuted}
            style={styles.input}
            maxLength={MAX_EXCUSE}
            accessibilityLabel="Mazeret"
          />
        </View>
      </Sheet>

      <Sheet
        visible={confirmClose}
        title="Etkinlik kapansın mı?"
        onClose={() => setConfirmClose(false)}
        footer={
          <SheetButton
            label="Evet, kapat"
            onPress={() => {
              setConfirmClose(false);
              setErr('');
              closeEvent(ev.id)
                .then(() => {
                  // Puan işlendi: gelmeyen varsa düşüş, hepsi geldiyse artış sesi (etkinlik_kapandi yalnızca bildirimdir).
                  if (going.length) sesCal(absent ? 'puan_dustu' : 'puan_artti');
                  const came = going.length - absent;
                  setSummary({ s: organizerPoints(ev.reason, came, going.length), came });
                })
                .catch(fail);
            }}
          />
        }>
        <Body style={{ paddingHorizontal: Bosluk.b20 }}>
          {absent ? `${absent} kişi gelmedi, ${going.length - absent} kişi geldi.` : going.length ? `${going.length} kişinin hepsi geldi.` : 'Gelen yok.'} Yoklama kesinleşir ve geri alınamaz. Sonra katılanlar yorum yapıp beğenebilir.
        </Body>
      </Sheet>

      <Sheet
        visible={confirmDelete}
        title="Silinsin mi?"
        onClose={() => setConfirmDelete(false)}
        footer={
          <SheetButton
            danger
            label="Evet, sil"
            onPress={() => {
              setConfirmDelete(false);
              deleteEvent(ev.id)
                .then(() => {
                  router.replace('/');
                })
                .catch(fail);
            }}
          />
        }>
        <Body style={{ paddingHorizontal: Bosluk.b20 }}>
          &quot;{ev.title}&quot;, yanıtları ve yorumlarıyla birlikte silinecek.{closed ? '' : ' Davetlilere iptal bildirimi gider.'}
        </Body>
      </Sheet>
    </Screen>
  );
}

function myAnswerTitle(i: Invitee, closed: boolean) {
  if (closed && i.rsvp === 'going') return i.attended === false ? 'Yoklamada gelmedin olarak işaretlendin' : 'Katıldın';
  if (i.rsvp === 'going') return 'Yanıtın: Katılıyorum';
  if (i.rsvp === 'notGoing') return 'Yanıtın: Katılamıyorum';
  return closed ? 'Yanıt vermedin' : 'Davet edildin';
}

function answerLabel(a: Attendee) {
  return a.rsvp === 'going' ? 'Katılıyorum' : a.rsvp === 'notGoing' ? 'Katılamıyorum' : 'Henüz yanıt vermedi';
}

function supportText(n: number, kinds: number) {
  return n ? `${n} destek tepkisi. Katılanlar ❤️ 👍 👀 ile destekleyebilir.` : `Katılanlar etkinliği ${kinds} tepkiyle destekleyebilir: ❤️ 👍 👀`;
}

function attendanceText(a: Attendee, closed: boolean, reason: string) {
  if (a.attended === true) return `Geldi · +${attendeeDelta(a, true, reason)} puan`;
  if (a.attended === false) return `Gelmedi · ${attendeeDelta(a, true, reason)} puan`;
  return closed ? 'Geldi' : 'İşaretlenmezse geldi sayılır';
}

function InfoLine({ icon, text, link }: { icon: 'calendar-days' | 'map-pin' | 'lock'; text: string; link?: boolean }) {
  return (
    <View style={styles.info}>
      <Icon name={icon} size={18} color={Brand.textMuted} />
      <Text style={[styles.infoText, link && { color: Brand.yellow }]}>{text}</Text>
    </View>
  );
}

function signed(n: number) {
  return n < 0 ? `\u2212${Math.abs(n)}` : `+${n}`;
}

function rsvpLabel(a: Attendee) {
  return a.rsvp === 'going' ? 'geliyor' : a.rsvp === 'notGoing' ? 'gelmiyor' : 'bekleniyor';
}

const GRAY = Brand.gray;
const CORAL = Brand.danger;

function RsvpBar({ counts }: { counts: { going: number; notGoing: number; pending: number } }) {
  const total = counts.going + counts.notGoing + counts.pending;
  return (
    <View style={{ marginTop: Bosluk.b22 }}>
      <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {total ? (
          <>
            <View style={{ flex: counts.going, backgroundColor: Brand.yellow }} />
            <View style={{ flex: counts.notGoing, backgroundColor: CORAL }} />
            <View style={{ flex: counts.pending, backgroundColor: GRAY }} />
          </>
        ) : null}
      </View>
      <Text style={styles.barText}>
        {counts.going} geliyor · {counts.notGoing} gelmiyor · {counts.pending} bekleniyor
      </Text>
    </View>
  );
}

function StatusDot({ rsvp }: { rsvp: Attendee['rsvp'] }) {
  const bg = rsvp === 'going' ? Brand.yellow : rsvp === 'notGoing' ? CORAL : GRAY;
  return (
    <View style={[styles.dot, { backgroundColor: bg }]}>
      {rsvp === 'going' ? (
        <Icon name="check" size={12} strokeWidth={3.2} color={Brand.black} />
      ) : rsvp === 'notGoing' ? (
        <Icon name="x" size={12} strokeWidth={3.2} color={Brand.black} />
      ) : (
        <Text style={styles.dotQ}>?</Text>
      )}
    </View>
  );
}

function ScoreCard({ n, label, good }: { n: string; label: string; good?: boolean }) {
  return (
    <View style={styles.scoreCard}>
      <Text style={[styles.scoreN, { color: good ? Brand.yellow : CORAL }]} adjustsFontSizeToFit numberOfLines={1}>
        {n}
      </Text>
      <Text style={styles.scoreL}>{label}</Text>
    </View>
  );
}

function Chip({ label, on, danger, onPress, testID }: { label: string; on?: boolean; danger?: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.chip, on && (danger ? styles.chipDanger : styles.chipOn)]}>
      <Text style={[styles.chipText, on && { color: Brand.black }]}>{label}</Text>
    </Pressable>
  );
}


const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, marginBottom: Bosluk.b8 },
  title: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text, marginTop: Bosluk.b2 },
  info: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, paddingVertical: 3 },
  infoText: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  done: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.yellow, marginTop: Bosluk.b10 },
  notice: { flexDirection: 'row', gap: Bosluk.b10, alignItems: 'center', marginTop: Bosluk.b16, paddingVertical: Bosluk.b8, paddingLeft: Bosluk.b10, paddingRight: Bosluk.b14, borderRadius: Kose.tam, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line },
  noticeNew: { borderColor: Brand.yellow },
  noticeIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  noticeAvatars: { flexDirection: 'row', alignItems: 'center' },
  noticeAv: { borderRadius: 15, borderWidth: 2, borderColor: Brand.surface, overflow: 'hidden' },
  noticeTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  noticeText: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: 1 },
  myBox: { marginTop: Bosluk.b16, padding: Bosluk.b16, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.yellow, gap: Bosluk.b8 },
  err: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.danger, marginTop: Bosluk.b8 },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: Brand.surfaceRaised },
  barText: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: Bosluk.b16, rowGap: Bosluk.b14 },
  cell: { width: '33.333%', alignItems: 'center', minHeight: 44, gap: Bosluk.b6 },
  avWrap: { width: 64, height: 64 },
  dot: { position: 'absolute', right: -4, bottom: -2, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Brand.black },
  dotQ: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.text, lineHeight: 14 },
  cellName: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text, maxWidth: '90%' },
  gridNote: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b12, opacity: 0.8 },
  scores: { flexDirection: 'row', gap: Bosluk.b10 },
  scoreCard: { flex: 1, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: Kose.k14, padding: Bosluk.b14, alignItems: 'center', gap: Bosluk.b6 },
  scoreN: { fontFamily: BrandFonts.headingBold, fontSize: Yazi.sayac },
  scoreL: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.text, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8 },
  chip: { minHeight: 40, paddingHorizontal: Bosluk.b14, borderRadius: Kose.k12, backgroundColor: Brand.surfaceRaised, justifyContent: 'center' },
  chipOn: { backgroundColor: Brand.yellow },
  chipDanger: { backgroundColor: Brand.danger },
  chipText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text },
  closeBox: { marginTop: Bosluk.b22, padding: Bosluk.b16, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.yellow, gap: Bosluk.b8 },
  closeTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  closeText: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted },
  input: {
    height: 52,
    borderRadius: Kose.k14,
    borderWidth: 1.5,
    borderColor: Brand.yellow,
    paddingHorizontal: Bosluk.b14,
    color: Brand.text,
    fontFamily: BrandFonts.body,
    fontSize: Yazi.kart,
  },
});
