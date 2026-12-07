import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader, Body, brandStyles, H2, Label, Screen } from '@/components/drawer/brand-ui';
import { Countdown } from '@/components/kimgeliyo/countdown';
import { FriendAvatar } from '@/components/kimgeliyo/friend-avatar';
import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { ShareBar } from '@/components/kimgeliyo/share-bar';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import { useNow } from '@/hooks/use-now';
import { formatEventDate } from '@/lib/date-utils';
import type { Friend } from '@/lib/demo-friends';
import { findReason } from '@/lib/event-reasons';
import { errorToMessage } from '@/lib/errors';
import { useAuth } from '@/lib/auth';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { inviteMessage, mapsUrl, type Attendee } from '@/lib/kimgeliyo-service';
import { attendeeDelta, rsvpCounts, SCORE_RULES } from '@/lib/social-score';


export default function EventDetailScreen() {
  const { id, yeni } = useLocalSearchParams<{ id: string; yeni?: string }>();
  const { profile } = useAuth();
  const { events, loading, friendById, setRsvp, setAttendance, deleteEvent } = useKimGeliyo();
  const now = useNow();
  const [excuseFor, setExcuseFor] = useState<Friend | null>(null);
  const [excuse, setExcuse] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [err, setErr] = useState('');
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
  const counts = rsvpCounts(ev);
  const people = ev.inviteeIds.map((fid) => ({ f: friendById(fid), a: ev.attendees[fid] ?? ({ rsvp: 'pending', attended: null } as Attendee) }));
  const going = people.filter((p) => p.a.rsvp === 'going');
  const notGoing = people.filter((p) => p.a.rsvp === 'notGoing');
  const pending = people.filter((p) => p.a.rsvp === 'pending');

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
        {!started ? <Countdown target={Date.parse(ev.startsAt)} now={now} /> : <Text style={styles.done}>Buluşma saati geldi. Yoklamayı al.</Text>}
      </View>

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
            <PersonRow key={f.id} f={f} sub={started ? attendanceText(a) : 'Geliyorum dedi'}>
              {started ? (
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
              <Chip label="Geri al" onPress={() => run(setRsvp(ev.id, f.id, 'pending'))} />
            </PersonRow>
          ) : null,
        )}
      </Section>

      <Section title="Yanıt bekleniyor" count={pending.length}>
        {pending.map(({ f }) =>
          f ? (
            <PersonRow key={f.id} f={f} sub={`@${f.username}`}>
              <Chip label="Geliyor" on onPress={() => run(setRsvp(ev.id, f.id, 'going'))} />
              <Chip
                label="Gelmiyor"
                onPress={() => {
                  setExcuse('');
                  setExcuseFor(f);
                }}
              />
            </PersonRow>
          ) : null,
        )}
      </Section>

      <H2>Sosyal puan</H2>
      <Body style={{ fontSize: 14, lineHeight: 21 }}>
        Sözünü tutan +{SCORE_RULES.keptPromise}. &quot;Katılıyorum&quot; deyip gelmeyen {SCORE_RULES.brokePromise}. Mazeretsiz &quot;katılmıyorum&quot;{' '}
        {SCORE_RULES.declinedNoExcuse}. Yoklama buluşma saatinden sonra alınır.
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

function attendanceText(a: Attendee) {
  if (a.attended === true) return `Geldi · +${attendeeDelta(a, true)} puan`;
  if (a.attended === false) return `Gelmedi · ${attendeeDelta(a, true)} puan`;
  return 'Yoklama bekliyor';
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
