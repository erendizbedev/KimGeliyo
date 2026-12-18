import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import { InviteCardOption } from '@/components/kimgeliyo/invite-card';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { FREE_MONTHLY_EVENT_LIMIT } from '@/lib/entitlements';
import { findReason } from '@/lib/event-reasons';
import { cardsForReason } from '@/lib/invite-cards';
import { Bosluk, Kose } from '@/constants/olcu';

/** "Premium" etiketi: kilitli sebeplerin ve özelliklerin yanında. */
export function PremiumTag({ locked, dark }: { locked?: boolean; dark?: boolean }) {
  const color = dark ? Brand.black : Brand.yellow;
  return (
    <View style={[styles.tag, dark && { borderColor: Brand.black }]} accessibilityLabel={locked ? 'Premium, kilitli' : 'Premium'}>
      {locked ? <Icon name="lock" size={13} color={color} strokeWidth={2.4} /> : null}
      <Text style={[styles.tagText, { color }]}>Premium</Text>
    </View>
  );
}

export type LockTopic = { kind: 'reason'; reason: string } | { kind: 'card'; reason: string } | { kind: 'limit' };

/** Kilitli bir şeye dokununca açılan pencere: neden kilitli, Premium'da ne var. */
export function PremiumLockSheet({ topic, onClose }: { topic: LockTopic | null; onClose: () => void }) {
  const reason = topic && topic.kind !== 'limit' ? findReason(topic.reason) : undefined;
  const cards = topic && topic.kind !== 'limit' ? cardsForReason(topic.reason) : [];
  const title =
    topic?.kind === 'limit'
      ? 'Bu ayki hakkın doldu'
      : topic?.kind === 'card'
        ? `${reason?.label ?? 'Bu sebep'} davet kartları Premium'a özel`
        : `${reason?.label ?? 'Bu sebep'} Premium'a özel`;

  return (
    <Sheet
      visible={!!topic}
      title={title}
      onClose={onClose}
      footer={
        <SheetButton
          label="Premium'a göz at"
          onPress={() => {
            onClose();
            router.push('/premium');
          }}
        />
      }>
      <ScrollView contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b8 }}>
        <View style={styles.hero}>
          <Icon name="lock" size={28} />
        </View>
        {topic?.kind === 'limit' ? (
          <Text style={styles.body}>
            Ücretsiz planda her ay {FREE_MONTHLY_EVENT_LIMIT} buluşma kurabilirsin. Yeni hakkın ayın 1&apos;inde gelir. Premium&apos;da
            istediğin kadar buluşma kurarsın. Arkadaşlarının buluşmalarına katılmak her zaman ücretsiz.
          </Text>
        ) : topic?.kind === 'card' ? (
          <Text style={styles.body}>
            Bu buluşmayı ücretsiz kurabilirsin. Premium&apos;la davetlilerine adlarının yazdığı özel tasarım bir kart gider.
          </Text>
        ) : (
          <Text style={styles.body}>
            Bu buluşma sebebi Kim Geliyo Premium üyelerine açık. Premium&apos;la seçersin, davetlilerine adlarının yazdığı özel bir kart
            gider.
          </Text>
        )}
        {cards.length ? (
          <>
            <Text style={styles.sub}>Bu sebebin özel davet kartları</Text>
            <View style={styles.grid}>
              {cards.map((c) => (
                <InviteCardOption key={c.id} template={c} text={{ guestName: 'Ayşe', hostName: '', title: '', when: '' }} locked />
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b4,
    borderWidth: 1.5,
    borderColor: Brand.yellow,
    borderRadius: Kose.tam,
    paddingHorizontal: Bosluk.b8,
    paddingVertical: 3,
  },
  tagText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 0.3 },
  hero: {
    width: 60,
    height: 60,
    borderRadius: Kose.k16,
    backgroundColor: Brand.yellowSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Bosluk.b4,
    marginBottom: Bosluk.b14,
  },
  body: { fontFamily: BrandFonts.body, fontSize: Yazi.vurgu, lineHeight: YaziSatir.vurgu, color: Brand.textMuted },
  sub: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.text, marginTop: Bosluk.b18, marginBottom: Bosluk.b10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: Bosluk.b10 },
});
