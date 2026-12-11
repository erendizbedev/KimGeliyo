import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Body, brandStyles, H2, Label, Screen } from '@/components/drawer/brand-ui';
import { Countdown } from '@/components/kimgeliyo/countdown';
import { EventComments, Reactions } from '@/components/kimgeliyo/event-comments';
import { FriendAvatar } from '@/components/kimgeliyo/friend-avatar';
import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { InviteCard } from '@/components/kimgeliyo/invite-card';
import { ShareBar } from '@/components/kimgeliyo/share-bar';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import { useNow } from '@/hooks/use-now';
import { formatEventDate } from '@/lib/date-utils';
import type { Friend } from '@/lib/demo-friends';
import { findReason } from '@/lib/event-reasons';
import { errorToMessage } from '@/lib/errors';
import { cardShareText, findCard } from '@/lib/invite-cards';
import { useAuth } from '@/lib/auth';
import { sesCal, type SesAdi } from '@/lib/ses';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { canSupport, inviteMessage, mapsUrl, REACTION_KINDS, type Attendee } from '@/lib/kimgeliyo-service';
import { attendeeDelta, rsvpCounts, SCORE_RULES } from '@/lib/social-score';


export default function EventDetailScreen() {
  const { id, yeni } = useLocalSearchParams<{ id: string; yeni?: string }>();
  const { profile, session } = useAuth();
  const { events, loading, friendById, setRsvp, setAttendance, deleteEvent, closeEvent, addComment, deleteComment, toggleReaction } = useKimGeliyo();
  const now = useNow();
  const [excuseFor, setExcuseFor] = useState<Friend | null>(null);
  const [excuse, setExcuse] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [err, setErr] = useState('');
  const [cardFor, setCardFor] = useState<string | null>(null);
  const [pickFor, setPickFor] = useState<string | null>(null);
  const ev = events.find((e) => e.id === id);

  if (!ev) {
    return (
      <Screen header={<AppHeader title="KimGeliyo" accent="?" />}>
        <Body>{loading ? 'Yükleniyor…' : 'Bu etkinlik bulunamadı.'}</Body>
      </Screen>
    );
  }

  const reason = findReason(ev.reason);
  const organizer = profile?.full_name || profile?.username || '';
  const started = Date.parse(ev.startsAt) <= now;
  const closed = !!ev.closedAt;
  const me = session?.userId ?? ev.ownerId;
  const counts = rsvpCounts(ev);
  const people = ev.inviteeIds.map((fid) => ({ f: friendById(fid), a: ev.attendees[fid] ?? ({ rsvp: 'pending', attended: null } as Attendee) }));
  const going = people.filter((p) => p.a.rsvp === 'going');
  const pick = people.find((p) => p.f && p.f.id === pickFor);
  const absent = going.filter((p) => p.a.attended === false).length;
  const card = findCard(ev.inviteCardId);
  const cardGuest = friendById(cardFor ?? ev.inviteeIds[0] ?? '');
  const closeLabel = !going.length ? 'Etkinliği kapat' : absent ? `Etkinliği kapat · ${absent} kişi gelmedi` : 'Herkes geldi · Etkinliği kapat';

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
    <Screen header={<AppHeader title="KimGeliyo" accent="?" />}>
      <View style={[brandStyles.card, { gap: 4 }]}>
        <View style={styles.headRow}>
          <ReasonBadge reason={ev.reason} size={52} />
          <View style={{ flex: 1 }}>
            <Label>{reason?.label ?? 'Buluşma'}</Label>
            <Text style={styles.title}>{ev.title}</Text>
          </View>
        </View>
        <InfoLine icon="calendar-days" text={formatEventDate(ev.startsAt)} />
        {ev.location ? (
          <Pressable onPress={() => Linking.openURL(mapsUrl(ev.location!))} accessibilityRole="link">
            <InfoLine icon="map-pin" text={[ev.location.name, ev.location.address].filter(Boolean).join(' · ')} link />
          </Pressable>
        ) : null}
        {!started ? (
          <Countdown target={Date.parse(ev.startsAt)} now={now} />
        ) : closed ? (
          <Text style={styles.done}>Etkinlik kapandı. Puanlar işlendi.</Text>
        ) : (
          <Text style={styles.done}>Etkinlik başladı. Kim geldi? Gelmeyenleri işaretle, sonra kapat.</Text>
        )}
      </View>

      {card ? (
        <>
          <H2>Davet kartı</H2>
          <Body style={{ fontSize: 14, lineHeight: 20, marginBottom: 10 }}>Her davetliye kendi adıyla gider. Kimin kartını görmek istersin?</Body>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 12 }}>
            {people.map(({ f }) =>
              f ? (
                <Chip key={f.id} label={f.full_name.split(' ')[0]} on={f.id === cardGuest?.id} onPress={() => setCardFor(f.id)} />
              ) : null,
            )}
          </ScrollView>
          <InviteCard
            template={card}
            text={{
              guestName: cardGuest?.full_name.split(' ')[0] ?? 'Davetli',
              hostName: organizer,
              title: ev.title,
              when: formatEventDate(ev.startsAt),
              place: ev.location ? [ev.location.name, ev.location.address].filter(Boolean).join(', ') : '',
            }}
          />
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
      <Body style={{ fontSize: 14, lineHeight: 20 }}>
        {supportText(ev.reactions.filter((r) => (REACTION_KINDS as readonly string[]).includes(r.kind)).length, REACTION_KINDS.length)}
      </Body>
      <View style={{ marginTop: 10 }}>
        <Reactions
          list={ev.reactions}
          me={me}
          big
          disabled={!canSupport(ev, me)}
          onPress={(k) => run(toggleReaction(ev.id, k))}
        />
      </View>

      <View style={[styles.notice, yeni ? styles.noticeNew : null]} accessibilityLiveRegion="polite">
        <View style={styles.noticeIcon}>
          <Icon name="check" size={16} strokeWidth={3} color={Brand.black} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.noticeTitle} numberOfLines={1}>
            {ev.inviteeIds.length} kişiye davet gitti
          </Text>
          <Text style={styles.noticeText} numberOfLines={1}>
            {organizer ? `${organizer} adına · yanıtlar aşağıda` : 'Yanıtlar aşağıda'}
          </Text>
        </View>
        <View style={styles.noticeAvatars}>
          {people.slice(0, 3).map(({ f }, i) =>
            f ? (
              <View key={f.id} style={[styles.noticeAv, i > 0 && { marginLeft: -8 }]}>
                <FriendAvatar look={f.avatar} size={26} />
              </View>
            ) : null,
          )}
        </View>
      </View>
      <ShareBar
        message={[
          card
            ? cardShareText(card, {
                guestName: cardGuest?.full_name.split(' ')[0] ?? 'Davetli',
                hostName: organizer,
                title: ev.title,
                when: formatEventDate(ev.startsAt),
                place: ev.location ? [ev.location.name, ev.location.address].filter(Boolean).join(', ') : '',
              })
            : '',
          inviteMessage(ev, organizer, formatEventDate(ev.startsAt)),
        ]
          .filter(Boolean)
          .join('\n\n')}
      />
      <Text style={styles.demo}>Demo: arkadaşların yanıtını sen işaretle.</Text>
      {err ? <Text style={styles.err}>{err}</Text> : null}

      <RsvpBar counts={counts} />
      <View style={styles.grid}>
        {people.map(({ f, a }) =>
          f ? (
            <Pressable
              key={f.id}
              onPress={() => setPickFor(f.id)}
              disabled={closed}
              accessibilityRole={closed ? 'text' : 'button'}
              accessibilityLabel={`${f.full_name.split(' ')[0]}, ${rsvpLabel(a)}`}
              style={styles.cell}>
              <View style={styles.avWrap}>
                <FriendAvatar look={f.avatar} size={64} />
                <StatusDot rsvp={a.rsvp} />
              </View>
              <Text style={styles.cellName} numberOfLines={1}>
                {f.full_name.split(' ')[0]}
              </Text>
            </Pressable>
          ) : null,
        )}
      </View>
      {closed ? null : <Text style={styles.gridNote}>Kişiye dokun, yanıtını işaretle</Text>}

      {started && !closed ? (
        <View style={styles.closeBox}>
          <Text style={styles.closeTitle}>Yoklamayı bitir</Text>
          <Text style={styles.closeText}>
            Gelmeyenleri &quot;Gelmedi&quot; diye işaretle. İşaretlemediğin herkes geldi sayılır. Kapatınca sosyal puanlar işlenir.
          </Text>
          <Pressable
            onPress={() => setConfirmClose(true)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.8 }]}>
            <Icon name="circle-check" size={20} color={Brand.black} />
            <Text style={styles.closeBtnText}>{closeLabel}</Text>
          </Pressable>
        </View>
      ) : null}

      {closed ? (
        <EventComments
          ev={ev}
          me={me}
          myName={organizer}
          friendById={friendById}
          onReact={(k, cid) => toggleReaction(ev.id, k, cid)}
          onComment={(t) => addComment(ev.id, t)}
          onDelete={(cid) => deleteComment(ev.id, cid)}
          onError={fail}
        />
      ) : null}
      {closed && err ? <Text style={styles.err}>{err}</Text> : null}

      <H2>Sosyal puan</H2>
      <View style={styles.scores}>
        <ScoreCard n={signed(SCORE_RULES.keptPromise)} label="Sözünü tutan" good />
        <ScoreCard n={signed(SCORE_RULES.brokePromise)} label={'"Katılıyorum" deyip gelmeyen'} />
        <ScoreCard n={signed(SCORE_RULES.declinedNoExcuse)} label={'Mazeretsiz "katılmıyorum"'} />
      </View>
      <Text style={styles.gridNote}>Puanlar organizatör etkinliği kapatınca işlenir.</Text>

      <Pressable
        onPress={() => setConfirmDelete(true)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.delete, pressed && { opacity: 0.7 }]}>
        <Icon name="trash-2" size={18} color={Brand.danger} />
        <Text style={styles.deleteText}>Etkinliği sil</Text>
      </Pressable>

      <Sheet visible={!!pick && !closed} title={pick?.f?.full_name ?? ''} onClose={() => setPickFor(null)}>
        {pick?.f ? (
          <View style={{ paddingHorizontal: 20, gap: 8 }}>
            {pick.a.rsvp === 'notGoing' && pick.a.excuse ? <Body style={{ fontSize: 14 }}>Mazeret: {pick.a.excuse}</Body> : null}
            {started && pick.a.rsvp === 'going' ? <Body style={{ fontSize: 14 }}>{attendanceText(pick.a, closed)}</Body> : null}
            <View style={styles.chips}>
              <Chip
                label="Geliyor"
                on={pick.a.rsvp === 'going'}
                onPress={() => {
                  run(setRsvp(ev.id, pick.f!.id, 'going'), 'isaret_geliyor');
                  setPickFor(null);
                }}
              />
              <Chip
                label="Gelmiyor"
                danger
                on={pick.a.rsvp === 'notGoing'}
                onPress={() => {
                  const f = pick.f!;
                  setPickFor(null);
                  setExcuse('');
                  setExcuseFor(f);
                }}
              />
              <Chip
                label="Beklemede"
                on={pick.a.rsvp === 'pending'}
                onPress={() => {
                  run(setRsvp(ev.id, pick.f!.id, 'pending'));
                  setPickFor(null);
                }}
              />
            </View>
            {started && pick.a.rsvp === 'going' ? (
              <View style={styles.chips}>
                <Chip
                  label="Geldi"
                  on={pick.a.attended === true}
                  onPress={() => {
                    run(setAttendance(ev.id, pick.f!.id, pick.a.attended === true ? null : true));
                    setPickFor(null);
                  }}
                />
                <Chip
                  label="Gelmedi"
                  danger
                  on={pick.a.attended === false}
                  onPress={() => {
                    run(setAttendance(ev.id, pick.f!.id, pick.a.attended === false ? null : false));
                    setPickFor(null);
                  }}
                />
              </View>
            ) : null}
          </View>
        ) : null}
      </Sheet>

      <Sheet
        visible={!!excuseFor}
        title="Mazereti ne?"
        onClose={() => setExcuseFor(null)}
        footer={
          <SheetButton
            label="Katılmıyor olarak işaretle"
            onPress={() => {
              if (excuseFor) run(setRsvp(ev.id, excuseFor.id, 'notGoing', excuse), 'isaret_gelmiyor');
              setExcuseFor(null);
            }}
          />
        }>
        <View style={{ paddingHorizontal: 20, gap: 8 }}>
          <Body style={{ fontSize: 15 }}>{excuseFor?.full_name} için mazeret (isteğe bağlı). Mazeretsiz ret {SCORE_RULES.declinedNoExcuse} puan.</Body>
          <TextInput
            value={excuse}
            onChangeText={setExcuse}
            placeholder="Örn. O gün şehir dışındayım"
            placeholderTextColor={Brand.textMuted}
            style={styles.input}
            maxLength={140}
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
                })
                .catch(fail);
            }}
          />
        }>
        <Body style={{ paddingHorizontal: 20 }}>
          {absent ? `${absent} kişi gelmedi, ${going.length - absent} kişi geldi.` : going.length ? `${going.length} kişinin hepsi geldi.` : 'Gelen yok.'} Yoklama kesinleşir ve geri alınamaz. Sonra katılanlar yorum yapıp beğenebilir.
        </Body>
      </Sheet>

      <Sheet
        visible={confirmDelete}
        title="Silinsin mi?"
        onClose={() => setConfirmDelete(false)}
        footer={
          <SheetButton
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
        <Body style={{ paddingHorizontal: 20 }}>&quot;{ev.title}&quot; ve yanıtları bu telefondan silinecek.</Body>
      </Sheet>
    </Screen>
  );
}

function supportText(n: number, kinds: number) {
  return n ? `${n} destek tepkisi. Katılanlar beğeni ya da kalple destekleyebilir.` : `Katılanlar etkinliği ${kinds} tepkiyle destekleyebilir: beğeni, kalp.`;
}

function attendanceText(a: Attendee, closed: boolean) {
  if (a.attended === true) return `Geldi · +${attendeeDelta(a, true)} puan`;
  if (a.attended === false) return `Gelmedi · ${attendeeDelta(a, true)} puan`;
  return closed ? 'Geldi' : 'İşaretlenmezse geldi sayılır';
}

function InfoLine({ icon, text, link }: { icon: 'calendar-days' | 'map-pin'; text: string; link?: boolean }) {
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

const GRAY = '#6B665A';
const CORAL = '#FF7A66';

function RsvpBar({ counts }: { counts: { going: number; notGoing: number; pending: number } }) {
  const total = counts.going + counts.notGoing + counts.pending;
  return (
    <View style={{ marginTop: 22 }}>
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

function Chip({ label, on, danger, onPress }: { label: string; on?: boolean; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.chip, on && (danger ? styles.chipDanger : styles.chipOn)]}>
      <Text style={[styles.chipText, on && { color: Brand.black }]}>{label}</Text>
    </Pressable>
  );
}


const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 8 },
  title: { fontFamily: BrandFonts.bodySemiBold, fontSize: 20, color: Brand.text, marginTop: 2 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
  infoText: { flex: 1, fontFamily: BrandFonts.body, fontSize: 15, color: Brand.textMuted },
  done: { fontFamily: BrandFonts.bodyMedium, fontSize: 15, color: Brand.yellow, marginTop: 10 },
  notice: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 16, paddingVertical: 8, paddingLeft: 10, paddingRight: 14, borderRadius: 999, backgroundColor: '#161616', borderWidth: 1, borderColor: '#2E2E2E' },
  noticeNew: { borderColor: Brand.yellow },
  noticeIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  noticeAvatars: { flexDirection: 'row', alignItems: 'center' },
  noticeAv: { borderRadius: 15, borderWidth: 2, borderColor: '#161616', overflow: 'hidden' },
  noticeTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: 15, color: Brand.text },
  noticeText: { fontFamily: BrandFonts.body, fontSize: 12, color: Brand.textMuted, marginTop: 1 },
  demo: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.textMuted, marginTop: 10 },
  err: { fontFamily: BrandFonts.bodyMedium, fontSize: 14, color: Brand.danger, marginTop: 8 },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: '#232323' },
  barText: { fontFamily: BrandFonts.bodyMedium, fontSize: 13, color: Brand.textMuted, marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 16, rowGap: 14 },
  cell: { width: '33.333%', alignItems: 'center', minHeight: 44, gap: 6 },
  avWrap: { width: 64, height: 64 },
  dot: { position: 'absolute', right: -4, bottom: -2, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: Brand.black },
  dotQ: { fontFamily: BrandFonts.bodySemiBold, fontSize: 12, color: Brand.text, lineHeight: 14 },
  cellName: { fontFamily: BrandFonts.bodyMedium, fontSize: 13, color: Brand.text, maxWidth: '90%' },
  gridNote: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.textMuted, marginTop: 12, opacity: 0.8 },
  scores: { flexDirection: 'row', gap: 10 },
  scoreCard: { flex: 1, backgroundColor: '#161616', borderWidth: 1, borderColor: '#2E2E2E', borderRadius: 14, padding: 14, alignItems: 'center', gap: 6 },
  scoreN: { fontFamily: BrandFonts.heading, fontSize: 44, letterSpacing: 1 },
  scoreL: { fontFamily: BrandFonts.body, fontSize: 12, color: '#F5F0E6', textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: 12, backgroundColor: Brand.surfaceRaised, justifyContent: 'center' },
  chipOn: { backgroundColor: Brand.yellow },
  chipDanger: { backgroundColor: Brand.danger },
  chipText: { fontFamily: BrandFonts.bodySemiBold, fontSize: 14, color: Brand.text },
  closeBox: { marginTop: 22, padding: 16, borderRadius: 16, borderWidth: 1.5, borderColor: Brand.yellow, gap: 8 },
  closeTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: 17, color: Brand.text },
  closeText: { fontFamily: BrandFonts.body, fontSize: 14, lineHeight: 20, color: Brand.textMuted },
  closeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, borderRadius: 14, backgroundColor: Brand.yellow, marginTop: 4 },
  closeBtnText: { fontFamily: BrandFonts.bodySemiBold, fontSize: 16, color: Brand.black },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, marginTop: 28 },
  deleteText: { fontFamily: BrandFonts.bodySemiBold, fontSize: 15, color: Brand.danger },
  input: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Brand.yellow,
    paddingHorizontal: 14,
    color: Brand.text,
    fontFamily: BrandFonts.body,
    fontSize: 16,
  },
});
