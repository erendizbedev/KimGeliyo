import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, brandStyles, H2, IconButton, Label, Screen } from '@/components/drawer/brand-ui';
import { ZilAltMenu } from '@/components/kimgeliyo/zil-alt-menu';
import { Countdown } from '@/components/kimgeliyo/countdown';
import { FriendAvatar } from '@/components/kimgeliyo/friend-avatar';
import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { Brand, BrandFonts } from '@/constants/brand';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { useFollow } from '@/lib/follow-context';
import { formatEventDate } from '@/lib/date-utils';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { needsClosing, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { rsvpCounts } from '@/lib/social-score';

// Başkalarından gelen davetler: arka uç bağlanınca gerçek veriyle değişecek (örnek).
const INVITES = [
  { title: 'Pazar kahvaltısı', sub: 'Mert · 8 kişi davetli', status: '5 geliyor', ok: true, reason: 'kahvalti' },
  { title: 'Doğum günü sürprizi', sub: 'Zeynep · 21 Aralık', status: 'Yanıt bekliyor', ok: false, reason: 'dogum-gunu' },
];


const open = (e: KimGeliyoEvent) => router.push({ pathname: '/etkinlik/[id]', params: { id: e.id } });

export default function HomeScreen() {
  const now = useNow();
  const { profile } = useAuth();
  const { events, friendById } = useKimGeliyo();
  const { unread, refreshNotifications } = useFollow();
  // Ana ekran her açıldığında zil rozeti tazelenir (arka planda sorgu yok).
  useFocusEffect(
    useCallback(() => {
      refreshNotifications();
    }, [refreshNotifications]),
  );
  const firstName = (profile?.full_name || profile?.username || '').split(' ')[0];

  const upcoming = events.filter((e) => Date.parse(e.startsAt) > now);
  const past = events.filter((e) => Date.parse(e.startsAt) <= now).reverse();
  const toClose = past.filter((e) => needsClosing(e, now));
  const next = upcoming[0];
  const rest = upcoming.slice(1);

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
          <Going event={next} friendById={friendById} />
        </Pressable>
      ) : (
        <Pressable
          onPress={() => router.push('/yeni-etkinlik')}
          accessibilityRole="button"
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

      {rest.length ? (
        <>
          <H2>Sıradaki buluşmalar</H2>
          {rest.map((e) => (
            <EventRow key={e.id} e={e} onPress={() => open(e)} sub={formatEventDate(e.startsAt)} pill={`${rsvpCounts(e).going} geliyor`} ok />
          ))}
        </>
      ) : null}

      <H2>Davetlerin</H2>
      {INVITES.map((it) => (
        <EventRow key={it.title} reason={it.reason} title={it.title} sub={it.sub} pill={it.status} ok={it.ok} />
      ))}

      {past.length ? (
        <>
          <H2>Geçmiş buluşmalar</H2>
          {past.map((e) => (
            <EventRow key={e.id} e={e} onPress={() => open(e)} sub={formatEventDate(e.startsAt)} pill={e.closedAt ? `Kapandı · ${e.comments.length} yorum` : 'Yoklama bekliyor'} ok={!!e.closedAt} />
          ))}
        </>
      ) : null}
    </Screen>
  );
}

function Going({ event, friendById }: { event: KimGeliyoEvent; friendById: ReturnType<typeof useKimGeliyo>['friendById'] }) {
  const c = rsvpCounts(event);
  const going = event.inviteeIds.filter((id) => event.attendees[id]?.rsvp === 'going').map(friendById).filter((f) => !!f);
  return (
    <View style={styles.going}>
      <View style={{ flexDirection: 'row' }}>
        {going.slice(0, 5).map((f, i) => (
          <View key={f.id} style={[styles.face, { marginLeft: i ? -10 : 0 }]}>
            <FriendAvatar look={f.avatar} size={30} />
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
  hello: { fontFamily: BrandFonts.heading, fontSize: 32, lineHeight: 38, letterSpacing: 0.3, color: Brand.text },
  nextCard: { marginTop: 18 },
  startBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: Brand.yellow },
  startTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: 16, color: Brand.black },
  startSub: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.black, marginTop: 2 },
  nextHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: 18, color: Brand.text, marginTop: 4 },
  meta: { fontFamily: BrandFonts.body, fontSize: 14, color: Brand.textMuted, marginTop: 10 },
  going: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  face: { borderRadius: 16, borderWidth: 2, borderColor: Brand.surface },
  goingText: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: 13, color: Brand.text },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  emptyIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontFamily: BrandFonts.body, fontSize: 15, color: Brand.text, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Brand.line },
  rowTitle: { fontFamily: BrandFonts.bodyMedium, fontSize: 16, color: Brand.text },
  rowSub: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.textMuted, marginTop: 2 },
  pill: {
    alignSelf: 'flex-start',
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 6,
  },
  pillOk: { backgroundColor: Brand.yellowSoft, color: Brand.yellow },
  pillWait: { backgroundColor: '#2A2A2A', color: Brand.textMuted },
});
