import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { ReasonBadge } from '@/components/kimgeliyo/icon';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { SegmentTabs, withCount } from '@/components/kimgeliyo/segment-tabs';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { formatEventDate } from '@/lib/date-utils';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { myInvite, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';

/** Satırdaki kısa durum: kendi etkinliğinde gelen sayısı, davetinde kendi yanıtın. */
function pillFor(e: KimGeliyoEvent, me: string | undefined, past: boolean): string {
  if (e.myRole === 'owner') return past ? (e.closedAt ? 'Kapandı' : 'Yoklama bekliyor') : `${e.counts.going} geliyor`;
  const r = myInvite(e, me)?.rsvp;
  const answer = r === 'going' ? 'Katılıyorum' : r === 'notGoing' ? 'Katılamıyorum' : 'Yanıt bekliyor';
  return `${e.owner.full_name} çağırdı · ${past && e.closedAt ? 'Kapandı' : answer}`;
}

/** Alt menüdeki "Etkinlikler": düzenlediğin ve davet edildiğin yaklaşan ve geçmiş buluşmalar (sunucudan). */
export default function EtkinliklerScreen() {
  const now = useNow();
  const { session } = useAuth();
  const { events, eventsStatus, eventsError, refreshEvents } = useKimGeliyo();
  useFocusEffect(
    useCallback(() => {
      void refreshEvents();
    }, [refreshEvents]),
  );
  const me = session?.userId;
  const upcoming = events.filter((e) => Date.parse(e.startsAt) > now);
  const past = events.filter((e) => Date.parse(e.startsAt) <= now).reverse();
  // Yerleşim 3: Yaklaşan / Geçmiş sekmeli, biri görünür.
  const [tab, setTab] = useState<'yaklasan' | 'gecmis'>('yaklasan');

  if (eventsStatus !== 'ready') {
    return (
      <Screen header={<AppHeader title="Etkinlikler" back={false} right={<ZilDugmesi />} />}>
        {eventsStatus === 'error' ? <LoadError message={eventsError ?? ''} onRetry={refreshEvents} /> : <Body>Yükleniyor…</Body>}
      </Screen>
    );
  }

  return (
    <Screen header={<AppHeader title="Etkinlikler" back={false} right={<ZilDugmesi />} />}>
      <SegmentTabs
        testID="etkinlik-sekmeler"
        value={tab}
        onChange={setTab}
        options={[
          { key: 'yaklasan', label: withCount('Yaklaşan', upcoming.length), testID: 'etkinlik-sekme-yaklasan' },
          { key: 'gecmis', label: withCount('Geçmiş', past.length), testID: 'etkinlik-sekme-gecmis' },
        ]}
      />
      {tab === 'yaklasan'
        ? upcoming.length
          ? upcoming.map((e) => <Row key={e.id} e={e} pill={pillFor(e, me, false)} />)
          : <Body>Yaklaşan buluşman yok.</Body>
        : past.length
          ? past.map((e) => <Row key={e.id} e={e} pill={pillFor(e, me, true)} />)
          : <Body>Henüz geçmiş buluşman yok.</Body>}
    </Screen>
  );
}

function Row({ e, pill }: { e: KimGeliyoEvent; pill: string }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/etkinlik/[id]', params: { id: e.id } })}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <ReasonBadge reason={e.reason} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={1}>
          {e.title}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {formatEventDate(e.startsAt)} · {pill}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
  },
  title: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  sub: {
    fontFamily: BrandFonts.body,
    fontSize: Yazi.metin,
    color: Brand.textMuted,
    marginTop: 2,
  },
});
