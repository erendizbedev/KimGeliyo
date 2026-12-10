import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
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
import { findCard } from '@/lib/invite-cards';
import { useAuth } from '@/lib/auth';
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
  const notGoing = people.filter((p) => p.a.rsvp === 'notGoing');
  const pending = people.filter((p) => p.a.rsvp === 'pending');
  const absent = going.filter((p) => p.a.attended === false).length;
  const card = findCard(ev.inviteCardId);
  const cardGuest = friendById(cardFor ?? ev.inviteeIds[0] ?? '');
  const closeLabel = !going.length ? 'Etkinliği kapat' : absent ? `Etkinliği kapat · ${absent} kişi gelmedi` : 'Herkes geldi · Etkinliği kapat';

  const run = (p: Promise<void>) => {
    setErr('');
    p.catch((e) => setErr(errorToMessage(e, 'Kaydedilemedi.')));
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

      <View style={styles.stats}>
        <Stat n={counts.going} label="Katılıyor" on />
        <Stat n={counts.notGoing} label="Katılmıyor" />
        <Stat n={counts.pending} label="Bekleniyor" />
      </View>

      <H2>Destekle</H2>
      <Body style={{ fontSize: 14, lineHeight: 20 }}>
        {supportText(ev.reactions.length, REACTION_KINDS.length)}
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
        <Icon name="send" size={20} color={yeni ? Brand.black : Brand.yellow} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.noticeTitle, yeni ? { color: Brand.black } : null]}>
            {ev.inviteeIds.length} kişiye bildirim gönderildi
          </Text>
          <Text style={[styles.noticeText, yeni ? { color: Brand.black } : null]}>
            {organizer ? `${organizer} adına davet gitti. ` : ''}Kimin gelip gelmeyeceği aşağıda görünecek.
          </Text>
        </View>
      </View>
      <ShareBar message={inviteMessage(ev, organizer, formatEventDate(ev.startsAt))} />
      <Text style={styles.demo}>Demo: arkadaşların yanıtını sen işaretle.</Text>
      {err ? <Text style={styles.err}>{err}</Text> : null}

      <Section title="Katılıyor" count={going.length}>
        {going.map(({ f, a }) =>
          f ? (
            <PersonRow key={f.id} f={f} sub={started ? attendanceText(a, closed) : 'Geliyorum dedi'}>
              {closed ? null : started ? (
                <>
                  <Chip label="Geldi" on={a.attended === true} onPress={() => run(setAttendance(ev.id, f.id, a.attended === true ? null : true))} />
                  <Chip label="Gelmedi" danger on={a.attended === false} onPress={() => run(setAttendance(ev.id, f.id, a.attended === false ? null : false))} />
                </>
              ) : (
                <Chip label="Vazgeçti" onPress={() => run(setRsvp(ev.id, f.id, 'pending'))} />
              )}
            </PersonRow>
          ) : null,
        )}
      </Section>

      <Section title="Katılmıyor" count={notGoing.length}>
        {notGoing.map(({ f, a }) =>
          f ? (
            <PersonRow key={f.id} f={f} sub={a.excuse ? `Mazeret: ${a.excuse}` : 'Mazeret yazmadı'}>
              {closed ? null : <Chip label="Geri al" onPress={() => run(setRsvp(ev.id, f.id, 'pending'))} />}
            </PersonRow>
          ) : null,
        )}
      </Section>

      <Section title="Yanıt bekleniyor" count={pending.length}>
        {pending.map(({ f }) =>
          f ? (
            <PersonRow key={f.id} f={f} sub={closed ? 'Yanıt vermedi' : `@${f.username}`}>
              {closed ? null : (
                <>
                  <Chip label="Geliyor" on onPress={() => run(setRsvp(ev.id, f.id, 'going'))} />
                  <Chip
                    label="Gelmiyor"
                    onPress={() => {
                      setExcuse('');
                      setExcuseFor(f);
                    }}
                  />
                </>
              )}
            </PersonRow>
          ) : null,
        )}
      </Section>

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
          onError={(e) => setErr(errorToMessage(e, 'Kaydedilemedi.'))}
        />
      ) : null}
      {closed && err ? <Text style={styles.err}>{err}</Text> : null}

      <H2>Sosyal puan</H2>
      <Body style={{ fontSize: 14, lineHeight: 21 }}>
        Sözünü tutan +{SCORE_RULES.keptPromise}. &quot;Katılıyorum&quot; deyip gelmeyen {SCORE_RULES.brokePromise}. Mazeretsiz &quot;katılmıyorum&quot;{' '}
        {SCORE_RULES.declinedNoExcuse}. Puanlar organizatör etkinliği kapatınca işlenir.
      </Body>

      <Pressable
        onPress={() => setConfirmDelete(true)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.delete, pressed && { opacity: 0.7 }]}>
        <Icon name="trash-2" size={18} color={Brand.danger} />
        <Text style={styles.deleteText}>Etkinliği sil</Text>
      </Pressable>

      <Sheet
        visible={!!excuseFor}
        title="Mazereti ne?"
        onClose={() => setExcuseFor(null)}
        footer={
          <SheetButton
            label="Katılmıyor olarak işaretle"
            onPress={() => {
              if (excuseFor) run(setRsvp(ev.id, excuseFor.id, 'notGoing', excuse));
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
              run(closeEvent(ev.id));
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
              deleteEvent(ev.id).then(() => router.replace('/'));
            }}
          />
        }>
        <Body style={{ paddingHorizontal: 20 }}>&quot;{ev.title}&quot; ve yanıtları bu telefondan silinecek.</Body>
      </Sheet>
    </Screen>
  );
}

function supportText(n: number, kinds: number) {
  return n ? `${n} destek tepkisi. Katılanlar beğeni, kalp ya da minnetle destekleyebilir.` : `Katılanlar etkinliği ${kinds} tepkiyle destekleyebilir: beğeni, kalp, minnet.`;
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

function Stat({ n, label, on }: { n: number; label: string; on?: boolean }) {
  return (
    <View style={[styles.stat, on && { backgroundColor: Brand.yellow }]}>
      <Text style={[styles.statN, on && { color: Brand.black }]}>{n}</Text>
      <Text style={[styles.statL, on && { color: Brand.black }]}>{label}</Text>
    </View>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (!count) return null;
  return (
    <>
      <H2>
        {title} · {count}
      </H2>
      {children}
    </>
  );
}

function PersonRow({ f, sub, children }: { f: Friend; sub: string; children: ReactNode }) {
  return (
    <View style={styles.person}>
      <View style={styles.personTop}>
        <FriendAvatar look={f.avatar} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{f.full_name}</Text>
          <Text style={styles.sub}>{sub}</Text>
        </View>
      </View>
      <View style={styles.chips}>{children}</View>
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
  stats: { flexDirection: 'row', gap: 10, marginTop: 22 },
  stat: { flex: 1, borderRadius: 16, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, paddingVertical: 12, alignItems: 'center' },
  statN: { fontFamily: BrandFonts.heading, fontSize: 28, color: Brand.yellow },
  statL: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.textMuted },
  notice: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 16, padding: 12, borderRadius: 14, backgroundColor: Brand.yellowSoft },
  noticeNew: { backgroundColor: Brand.yellow },
  noticeTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: 15, color: Brand.text },
  noticeText: { fontFamily: BrandFonts.body, fontSize: 14, lineHeight: 20, color: Brand.textMuted, marginTop: 2 },
  demo: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.textMuted, marginTop: 10 },
  err: { fontFamily: BrandFonts.bodyMedium, fontSize: 14, color: Brand.danger, marginTop: 8 },
  person: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Brand.line, gap: 10 },
  personTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontFamily: BrandFonts.bodyMedium, fontSize: 16, color: Brand.text },
  sub: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.textMuted, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 56 },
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
