import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { InviteCardOption } from '@/components/kimgeliyo/invite-card';
import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { EtkinlikIkonu, IkonKutu, Satir } from '@/components/sevdigim';
import { Brand, BrandFonts, type PastelTon } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { FREE_MONTHLY_EVENT_LIMIT } from '@/lib/entitlements';
import { findReason } from '@/lib/event-reasons';
import { cardsForReason } from '@/lib/invite-cards';
import { Bosluk, Ikon, Kose, SAYFA_KENAR } from '@/constants/olcu';

/** "Premium" etiketi: kilitli türlerin ve özelliklerin yanında. */
export function PremiumTag({ locked }: { locked?: boolean }) {
  return (
    <View style={styles.tag} accessibilityLabel={locked ? 'Premium, kilitli' : 'Premium'}>
      {locked ? <Icon name="lock" size={Ikon.kucuk * ETKIN_OLCEK} color={Brand.lavanta} strokeWidth={2.4} /> : null}
      <Text style={styles.tagText} maxFontSizeMultiplier={1.15}>
        Premium
      </Text>
    </View>
  );
}

export type LockTopic =
  | { kind: 'reason'; reason: string }
  | { kind: 'card'; reason: string }
  /** `yenilenme`: yeni hakkın geleceği gün ("1 Ocak tarihinde"); `kalan`: bu ay kalan hak (0 = doldu). */
  | { kind: 'limit'; yenilenme: string; kalan: number };

/** Kilitli bir şeye ya da aylık hakka dokununca açılan pencere: durum ne, şimdi ne yapılabilir. */
export function PremiumLockSheet({ topic, onClose }: { topic: LockTopic | null; onClose: () => void }) {
  const reason = topic && topic.kind !== 'limit' ? findReason(topic.reason) : undefined;
  const cards = topic && topic.kind !== 'limit' ? cardsForReason(topic.reason) : [];
  const ad = reason?.label ?? 'Bu tür';
  const doldu = topic?.kind === 'limit' && topic.kalan <= 0;

  return (
    <Sheet
      visible={!!topic}
      title={topic?.kind === 'limit' ? (doldu ? 'Bu ayki hakkın doldu' : 'Etkinlik hakkın') : 'Premium'}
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
      <ScrollView contentContainerStyle={styles.icerik}>
        {topic?.kind === 'limit' ? (
          <>
            <Text style={styles.body} maxFontSizeMultiplier={1.3}>
              {doldu
                ? `Ücretsiz planda ayda ${FREE_MONTHLY_EVENT_LIMIT} etkinlik oluşturabilirsin. Şimdi yapabileceklerin:`
                : `Bu ay ${topic.kalan} etkinlik daha oluşturabilirsin. Ücretsiz planda ayda ${FREE_MONTHLY_EVENT_LIMIT} etkinlik var.`}
            </Text>
            <Madde ikon="calendar-days" ton="seftali" baslik={doldu ? 'Yeni hakkını bekle' : 'Hakkın her ay yenilenir'} metin={`Yeni hakkın ${topic.yenilenme} gelir.`} />
            <Madde ikon="users" ton="nane" baslik="Davetlere katıl" metin="Arkadaşlarının etkinliklerine katılmak her zaman ücretsiz." />
            <Madde ikon="crown" ton="lavanta" baslik="Premium'a geç" metin="İstediğin kadar etkinlik oluştur." />
          </>
        ) : (
          <>
            <View style={styles.hero}>
              <EtkinlikIkonu reason={reason?.key} boyut={56} />
              <Text style={styles.heroYazi} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
                {topic?.kind === 'card' ? `${ad} davet kartları Premium'a özel` : `${ad} Premium'a özel`}
              </Text>
            </View>
            <Text style={styles.body} maxFontSizeMultiplier={1.3}>
              {topic?.kind === 'card'
                ? "Bu etkinliği ücretsiz oluşturabilirsin. Premium'da davetlilerine, üstünde adları yazan özel bir kart gider."
                : cards.length
                  ? "Bu etkinlik türü Premium üyelerine açık. Davetlilerine, üstünde adları yazan özel bir kart da gider."
                  : 'Bu etkinlik türü Premium üyelerine açık. Diğer türleri ücretsiz kullanabilirsin.'}
            </Text>
          </>
        )}
        {cards.length ? (
          <>
            <Text style={styles.sub} maxFontSizeMultiplier={1.3}>
              Bu türün özel davet kartları
            </Text>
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

/** Seçenek satırı: ikon + başlık + kısa açıklama. */
function Madde({ ikon, ton, baslik, metin }: { ikon: IconName; ton: PastelTon; baslik: string; metin: string }) {
  return (
    <Satir sol={<IkonKutu ikon={ikon} ton={ton} boyut={48} />}>
      <Text style={styles.maddeBaslik} maxFontSizeMultiplier={1.3}>
        {baslik}
      </Text>
      <Text style={styles.maddeMetin} maxFontSizeMultiplier={1.3}>
        {metin}
      </Text>
    </Satir>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b4,
    borderWidth: 1,
    borderColor: Brand.lavanta,
    borderRadius: Kose.tam,
    paddingHorizontal: Bosluk.b8,
    paddingVertical: 3,
  },
  tagText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.lavanta },
  icerik: { paddingHorizontal: SAYFA_KENAR, paddingBottom: Bosluk.b8, gap: Bosluk.b14 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  heroYazi: { flex: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, lineHeight: 24, color: Brand.text },
  body: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.textMuted },
  maddeBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  maddeMetin: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted },
  sub: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: Bosluk.b10 },
});
