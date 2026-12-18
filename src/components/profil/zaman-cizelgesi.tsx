import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Hap } from '@/components/kimgeliyo/etkinlik-listesi';
import { ReasonBadge } from '@/components/kimgeliyo/icon';
import { Brand, BrandFonts } from '@/constants/brand';
import { HISTORY_LABELS, type HistoryItem, type HistoryStatus } from '@/lib/activity';
import { formatShortDate } from '@/lib/date-utils';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

/** Durum renkleri: geldi yeşil, gelmedi kırmızı, düzenledi vurgu; diğerleri soluk. */
const RENK: Record<HistoryStatus, string> = {
  organized: Brand.yellow,
  came: Brand.success,
  noShow: Brand.danger,
  excused: Brand.textMuted,
  declined: Brand.danger,
  going: Brand.text,
  pending: Brand.textMuted,
  unmarked: Brand.textMuted,
};

/**
 * Profil > Geçmiş (tasarım 30): ana sayfa dilinde kartlar. Solda durum renginde ince şerit,
 * sebep rozeti, başlık; altında durum hapı ve kısa tarih · yer.
 */
export function GecmisKartlari({ items, onOpen }: { items: readonly HistoryItem[]; onOpen: (id: string) => void }) {
  return (
    <View testID="profil-zaman-cizelgesi" style={styles.list}>
      {items.map(({ event: e, status }) => {
        const color = RENK[status];
        const meta = [formatShortDate(e.startsAt), e.location?.name].filter(Boolean).join(' · ');
        return (
          <Pressable
            key={e.id}
            onPress={() => onOpen(e.id)}
            accessibilityRole="button"
            accessibilityLabel={`${e.title}, ${HISTORY_LABELS[status]}`}
            style={({ pressed }) => [styles.kart, pressed && { opacity: 0.85 }]}>
            <View style={[styles.serit, { backgroundColor: color }]} />
            <ReasonBadge reason={e.reason} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={styles.baslik} numberOfLines={1}>
                {e.title}
              </Text>
              <View style={styles.alt}>
                <Hap text={HISTORY_LABELS[status]} color={color} bg={`${color}29`} />
                <Text style={styles.meta} numberOfLines={2}>
                  {meta}
                </Text>
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Bosluk.b10 },
  kart: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b12,
    minHeight: 74,
    paddingVertical: Bosluk.b12,
    paddingLeft: Bosluk.b16,
    paddingRight: Bosluk.b14,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.line,
    borderRadius: Kose.k20,
    overflow: 'hidden',
  },
  serit: { position: 'absolute', left: 0, top: 16, bottom: 16, width: 4, borderRadius: Kose.k4 },
  baslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, lineHeight: YaziSatir.vurgu, color: Brand.text },
  alt: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Bosluk.b6, marginTop: Bosluk.b6 },
  meta: { flexShrink: 1, fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
});
