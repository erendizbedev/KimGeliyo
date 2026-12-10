import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H2, Screen } from '@/components/drawer/brand-ui';
import { ReasonBadge } from '@/components/kimgeliyo/icon';
import { Brand, BrandFonts } from '@/constants/brand';
import { useNow } from '@/hooks/use-now';
import { formatEventDate } from '@/lib/date-utils';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { rsvpCounts } from '@/lib/social-score';

/** Alt menüdeki "Etkinlikler": oluşturduğun yaklaşan ve geçmiş buluşmalar. */
export default function EtkinliklerScreen() {
  const now = useNow();
  const { events } = useKimGeliyo();
  const upcoming = events.filter((e) => Date.parse(e.startsAt) > now);
  const past = events.filter((e) => Date.parse(e.startsAt) <= now).reverse();

  return (
    <Screen header={<AppHeader title="Etkinlikler" />}>
      <H2>Yaklaşan</H2>
      {upcoming.length ? upcoming.map((e) => <Row key={e.id} e={e} pill={`${rsvpCounts(e).going} geliyor`} />) : <Body>Yaklaşan buluşman yok.</Body>}
      <H2>Geçmiş</H2>
      {past.length ? (
        past.map((e) => <Row key={e.id} e={e} pill={e.closedAt ? 'Kapandı' : 'Yoklama bekliyor'} />)
      ) : (
        <Body>Henüz geçmiş buluşman yok.</Body>
      )}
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
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
  },
  title: { fontFamily: BrandFonts.bodyMedium, fontSize: 16, color: Brand.text },
  sub: {
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.textMuted,
    marginTop: 2,
  },
});
