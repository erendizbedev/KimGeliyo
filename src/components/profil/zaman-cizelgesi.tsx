import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { HISTORY_LABELS, historyByMonth, type HistoryItem, type HistoryStatus } from '@/lib/activity';
import type { PersonStats } from '@/lib/badges';
import { formatEventDate } from '@/lib/date-utils';

/** Tasarım 5 · Zaman çizelgesi: geldi ✓ yeşil, gelmedi ✕ kırmızı, düzenledi ★ vurgu; diğerleri soluk nokta. */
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

/** Profilin en üstündeki ince sosyal puan çubuğu: puan, gelme oranı, geldi/gelmedi çubuğu ve sayılar. */
export function PuanCubugu({ stats }: { stats: PersonStats }) {
  const promised = stats.kept + stats.broke;
  const rate = Math.round(stats.keepRate * 100);
  return (
    <Pressable
      testID="profil-puan-cubugu"
      onPress={() => router.push('/sosyal-puan')}
      accessibilityRole="button"
      accessibilityLabel={`Sosyal puan ${stats.score}${promised ? `, gelme oranı yüzde ${rate}` : ''}`}
      style={({ pressed }) => [styles.puanKart, pressed && { opacity: 0.8 }]}>
      <View style={styles.puanUst}>
        <Text testID="profil-puan" style={styles.puanN} maxFontSizeMultiplier={1.1}>
          {stats.score}
        </Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>SOSYAL PUAN</Text>
          <Text style={styles.puanBaslik}>{promised ? `Gelme oranı %${rate}` : 'Henüz kapanmış etkinlik yok'}</Text>
        </View>
      </View>
      <View style={styles.cubuk}>
        {stats.kept ? <View style={[styles.parca, { flex: stats.kept, backgroundColor: Brand.success }]} /> : null}
        {stats.broke ? <View style={[styles.parca, { flex: stats.broke, backgroundColor: Brand.danger }]} /> : null}
      </View>
      <View style={styles.lejant}>
        <Lejant n={stats.kept} label="geldi" color={Brand.success} />
        <Lejant n={stats.broke} label="gelmedi" color={Brand.danger} />
        <Lejant n={stats.organized} label="düzenledi" color={Brand.yellow} />
      </View>
    </Pressable>
  );
}

function Lejant({ n, label, color }: { n: number; label: string; color: string }) {
  return (
    <View style={styles.lejantOge}>
      <View style={[styles.nokta, { backgroundColor: color }]} />
      <Text style={styles.lejantYazi}>
        <Text style={styles.lejantN}>{n}</Text> {label}
      </Text>
    </View>
  );
}

function DurumIkon({ status, color }: { status: HistoryStatus; color: string }) {
  const p = { stroke: color, strokeWidth: 2.2, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24">
      {status === 'came' ? <Path {...p} d="M5 12.5l4.5 4.5L19 7.5" /> : null}
      {status === 'noShow' || status === 'declined' ? <Path {...p} d="M7 7l10 10M17 7L7 17" /> : null}
      {status === 'organized' ? (
        <Path fill={color} d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />
      ) : null}
      {!['came', 'noShow', 'declined', 'organized'].includes(status) ? <Circle cx={12} cy={12} r={4} fill={color} /> : null}
    </Svg>
  );
}

/** Geçmiş: ay başlıklı dikey zaman çizgisi, her etkinlik bir kart. */
export function ZamanCizelgesi({ items, onOpen }: { items: readonly HistoryItem[]; onOpen: (id: string) => void }) {
  return (
    <View testID="profil-zaman-cizelgesi">
      {historyByMonth(items).map((g) => (
        <View key={g.key}>
          {g.label ? <Text style={styles.ay}>{g.label}</Text> : null}
          <View>
            <View style={styles.cizgi} />
            {g.items.map(({ event: e, status }) => {
              const color = RENK[status];
              const meta = [formatEventDate(e.startsAt), e.location?.name].filter(Boolean).join(' · ');
              return (
                <Pressable
                  key={e.id}
                  onPress={() => onOpen(e.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${e.title}, ${HISTORY_LABELS[status]}`}
                  style={({ pressed }) => [styles.satir, pressed && { opacity: 0.8 }]}>
                  <View style={styles.dugum}>
                    <View style={[styles.dugumIc, { borderColor: color, backgroundColor: `${color}26` }]}>
                      <DurumIkon status={status} color={color} />
                    </View>
                  </View>
                  <View style={styles.kart}>
                    <View style={[styles.serit, { backgroundColor: color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.baslik} numberOfLines={1}>
                        {e.title}
                      </Text>
                      <Text style={styles.meta} numberOfLines={1}>
                        {meta}
                      </Text>
                    </View>
                    <Text style={[styles.durum, { color }]} numberOfLines={2}>
                      {HISTORY_LABELS[status]}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const DUGUM = 30;

const styles = StyleSheet.create({
  puanKart: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: 20, padding: 16, marginTop: 12 },
  puanUst: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  puanN: { fontFamily: BrandFonts.headingBold, fontSize: Yazi.sayac + 6, color: Brand.yellow, minWidth: 56 },
  kicker: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk - 1, letterSpacing: 1.4, color: Brand.yellow },
  puanBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text, marginTop: 2 },
  cubuk: { flexDirection: 'row', gap: 3, height: 8, borderRadius: 4, backgroundColor: Brand.surfaceRaised, marginTop: 14, overflow: 'hidden' },
  parca: { height: 8, borderRadius: 4 },
  lejant: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4, marginTop: 10 },
  lejantOge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  nokta: { width: 7, height: 7, borderRadius: 4 },
  lejantYazi: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  lejantN: { fontFamily: BrandFonts.bodySemiBold, color: Brand.text },
  ay: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk - 1, letterSpacing: 1.4, color: Brand.textMuted, marginTop: 18, marginBottom: 10, marginLeft: 2 },
  cizgi: { position: 'absolute', left: DUGUM / 2 - 1, top: 20, bottom: 20, width: 2, backgroundColor: Brand.line },
  satir: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  dugum: { width: DUGUM, height: DUGUM, borderRadius: DUGUM / 2, backgroundColor: Brand.black, alignItems: 'center', justifyContent: 'center' },
  dugumIc: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.3, alignItems: 'center', justifyContent: 'center' },
  kart: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 60,
    paddingVertical: 10,
    paddingLeft: 16,
    paddingRight: 14,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.line,
    borderRadius: 18,
    overflow: 'hidden',
  },
  serit: { position: 'absolute', left: 0, top: 14, bottom: 14, width: 3, borderRadius: 1.5 },
  baslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 0.5, color: Brand.text },
  meta: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: 3 },
  durum: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk - 1, textAlign: 'right', maxWidth: 96 },
});
