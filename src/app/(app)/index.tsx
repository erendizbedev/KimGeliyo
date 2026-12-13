import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, brandStyles, IconButton, Label, Screen } from '@/components/drawer/brand-ui';
import { ZilAltMenu } from '@/components/kimgeliyo/zil-alt-menu';
import { Countdown } from '@/components/kimgeliyo/countdown';
import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { SegmentTabs, withCount } from '@/components/kimgeliyo/segment-tabs';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { useFollow } from '@/lib/follow-context';
import { formatEventDate } from '@/lib/date-utils';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { myInvite, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';

type HomeTab = 'siradaki' | 'davetler' | 'gecmis';

const open = (e: KimGeliyoEvent) => router.push({ pathname: '/etkinlik/[id]', params: { id: e.id } });

export default function HomeScreen() {
  const now = useNow();
  const { profile, session } = useAuth();
  const { events, eventsStatus, eventsError, refreshEvents } = useKimGeliyo();
  const { unread, refreshNotifications } = useFollow();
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

  return (
    <Screen
      header={
        <AppHeader
          title="KimGeliyo"
          accent="?"
          right={
            <IconButton
              testID="bildirimler-ac"
              icon={require('@/assets/images/menu-icons/bell.png')}
              label="Bildirimler"
              badge={unread}
              onPress={() => router.push('/bildirimler')}
            />
          }
        />
      }
      bareFooter
      footer={<ZilAltMenu />}>
      <Text style={styles.hello} maxFontSizeMultiplier={1.15} accessibilityRole="header">
        {firstName ? `Merhaba ${firstName},` : 'Merhaba,'} <Text style={{ color: Brand.yellow }}>kim geliyor bakalım.</Text>
      </Text>

      {eventsStatus === 'error' ? <LoadError message={eventsError ?? ''} onRetry={refreshEvents} testID="ana-sayfa-hata" /> : null}

      {eventsStatus !== 'ready' ? null : (
        <>
      {toClose.map((e) => (
        <Pressable
          key={e.id}
          onPress={() => open(e)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.startBanner, pressed && { opacity: 0.85 }]}>
          <Icon name="bell-ring" size={22} color={Brand.black} />
          <View style={{ flex: 1 }}>
            <Text style={styles.startTitle} numberOfLines={1}>
              &quot;{e.title}&quot; başladı
            </Text>
            <Text style={styles.startSub}>Kim geldi? Katılımı işaretle, etkinliği kapat.</Text>
          </View>
          <Icon name="chevron-right" size={20} color={Brand.black} />
        </Pressable>
      ))}

      {next ? (
        <Pressable onPress={() => open(next)} accessibilityRole="button" style={({ pressed }) => [brandStyles.card, styles.nextCard, pressed && { opacity: 0.85 }]}>
          <View style={styles.nextHead}>
            <ReasonBadge reason={next.reason} size={48} />
            <View style={{ flex: 1 }}>
              <Label>Yaklaşan buluşma</Label>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {next.title}
              </Text>
            </View>
          </View>
          <Text style={styles.meta} numberOfLines={2}>
            {formatEventDate(next.startsAt)}
            {next.location?.name ? ` · ${next.location.name}` : ''}
          </Text>
          <Countdown target={Date.parse(next.startsAt)} now={now} />
          {next.myRole === 'invitee' ? <Text style={styles.meta}>Düzenleyen: {next.owner.full_name}</Text> : null}
          <Going event={next} />
        </Pressable>
      ) : (
        <Pressable
          onPress={() => router.push('/yeni-etkinlik')}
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

      <SegmentTabs
        testID="ana-sekmeler"
        value={tab}
        onChange={setPicked}
        options={[
          { key: 'siradaki', label: withCount('Sıradaki', rest.length), testID: 'ana-sekme-siradaki' },
          { key: 'davetler', label: withCount('Davetler', invites.length), testID: 'ana-sekme-davetler' },
          { key: 'gecmis', label: withCount('Geçmiş', past.length), testID: 'ana-sekme-gecmis' },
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
          invites.map((e) => {
            const answer = myInvite(e, me)?.rsvp;
            return (
              <EventRow
                key={e.id}
                e={e}
                onPress={() => open(e)}
                sub={subline(e)}
                pill={answer === 'notGoing' ? 'Katılamıyorum dedin' : 'Yanıt bekliyor'}
                ok={false}
              />
            );
          })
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

/** Tarih; başkasının etkinliğinde düzenleyenin adıyla. */
function subline(e: KimGeliyoEvent) {
  return e.myRole === 'owner' ? formatEventDate(e.startsAt) : `${e.owner.full_name} · ${formatEventDate(e.startsAt)}`;
}

function Going({ event }: { event: KimGeliyoEvent }) {
  const c = event.counts;
  const going = event.invitees.filter((p) => p.rsvp === 'going');
  return (
    <View style={styles.going}>
      <View style={{ flexDirection: 'row' }}>
        {going.slice(0, 5).map((f, i) => (
          <View key={f.id} style={[styles.face, { marginLeft: i ? -10 : 0 }]}>
            <UyeAvatar person={f} size={30} />
          </View>
        ))}
      </View>
      <Text style={styles.goingText} numberOfLines={1}>
        {c.going} geliyor · {c.notGoing} gelmiyor · {c.pending} bekleniyor
      </Text>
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
}: {
  e?: KimGeliyoEvent;
  reason?: string;
  title?: string;
  sub: string;
  pill: string;
  ok: boolean;
  onPress?: () => void;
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
        <Text style={[styles.pill, ok ? styles.pillOk : styles.pillWait]} maxFontSizeMultiplier={1.2}>
          {pill}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hello: { fontFamily: 'Anton', fontSize: 32, lineHeight: 38, letterSpacing: 0.3, color: Brand.text },
  nextCard: { marginTop: 14 },
  startBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: Brand.yellow },
  startTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.black },
  startSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.black, marginTop: 2 },
  nextHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text, marginTop: 4 },
  meta: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: 10 },
  going: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  face: { borderRadius: 16, borderWidth: 2, borderColor: Brand.surface },
  goingText: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  emptyIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.text, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Brand.line },
  rowTitle: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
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
