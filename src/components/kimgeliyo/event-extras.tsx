/** Etkinlik puanı rozeti, hikaye kartı ve organizatör puan özeti (tasarım tasarim/puan-hikaye-v1). */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Sheet, SheetButton } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { reasonPoints, reasonTier, TIER_LABELS, type OrganizerSummary } from '@/lib/event-points';
import { pickLine, storyFor } from '@/lib/event-story';
import { Bosluk, Kose } from '@/constants/olcu';

/** "Bu etkinliğin puanı +20" kartı (davet ekranı). */
export function EventPointsCard({ reason }: { reason: string | null | undefined }) {
  if (!reason) return null;
  return (
    <View style={styles.points} accessibilityLabel={`Bu etkinliğin puanı artı ${reasonPoints(reason)}`}>
      <View style={{ flex: 1 }}>
        <Text style={styles.tag}>BU ETKİNLİĞİN PUANI</Text>
        <Text style={styles.muted}>Kademe: {TIER_LABELS[reasonTier(reason)]} · rozetinle x2&apos;ye kadar</Text>
      </View>
      <Text style={styles.big}>+{reasonPoints(reason)}</Text>
    </View>
  );
}

/** Her davetliye farklı söz; dokununca sıradaki gelir. Hikayesi olmayan sebepte hiçbir şey göstermez. */
export function StoryCard({ reason, seed }: { reason: string; seed: string }) {
  const [offset, setOffset] = useState(0);
  const story = storyFor(reason);
  if (!story) return null;
  return (
    <Pressable onPress={() => setOffset((n) => n + 1)} accessibilityRole="button" accessibilityHint="Yeni söz göster" style={styles.story}>
      <View style={styles.row}>
        <Text style={[styles.tag, { flex: 1 }]}>BUGÜNÜN SÖZÜ · SANA ÖZEL</Text>
        <Text style={styles.pill}>+{reasonPoints(reason)} puan</Text>
      </View>
      <Text style={styles.line}>“{pickLine(story.lines, seed, offset)}”</Text>
      {story.tips ? <Text style={styles.muted}>{story.tips}</Text> : null}
      <Text style={styles.hint}>Dokun, yeni söz gelsin</Text>
    </Pressable>
  );
}

/** Yoklama kapanınca organizatöre puan özeti. */
export function OrganizerSummarySheet({ summary, came, onClose }: { summary: OrganizerSummary | null; came: number; onClose: () => void }) {
  const s = summary;
  return (
    <Sheet visible={!!s} title="Organizatör puanın" onClose={onClose} footer={<SheetButton label="Harika" onPress={onClose} />}>
      {s ? (
        <View style={{ paddingHorizontal: Bosluk.b20, gap: Bosluk.b6 }}>
          <Text style={styles.muted}>
            {came} kişi geldi · katılım %{Math.round(s.rate * 100)}
          </Text>
          {s.total ? (
            <>
              <Row k="Etkinlik puanı" v={`+${s.eventPoints}`} />
              <Row k={`Gelen kişi başı (+2)`} v={`+${s.attendeePoints}`} />
              <Row k="Katılım oranı bonusu" v={`+${s.rateBonus}`} />
              <Row k="Yoğunluk çarpanı" v={`x${s.densityMultiplier}`} accent />
              <Text style={[styles.big, { textAlign: 'center', marginTop: Bosluk.b4 }]}>+{s.total}</Text>
              <Text style={[styles.hint, { textAlign: 'center' }]}>5–9 kişi x2 · 10 ve üstü x3</Text>
            </>
          ) : (
            <Text style={styles.muted}>Kimse gelmediği için organizatör puanı yok.</Text>
          )}
        </View>
      ) : null}
    </Sheet>
  );
}

function Row({ k, v, accent }: { k: string; v: string; accent?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowK, accent && { color: Brand.yellow }]}>{k}</Text>
      <Text style={[styles.rowV, accent && { color: Brand.yellow }]}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  points: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b10,
    backgroundColor: Brand.surfaceRaised,
    borderColor: Brand.line,
    borderWidth: 1,
    borderRadius: Kose.k16,
    padding: Bosluk.b12,
    marginBottom: Bosluk.b10,
  },
  story: { backgroundColor: Brand.surface, borderColor: Brand.yellow, borderWidth: 1, borderRadius: Kose.k16, padding: Bosluk.b14, gap: Bosluk.b6, marginTop: Bosluk.b10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8 },
  tag: { color: Brand.textMuted, fontSize: Yazi.etiket, fontFamily: BrandFonts.bodySemiBold, letterSpacing: 0.6 },
  muted: { color: Brand.textMuted, fontSize: Yazi.metin, fontFamily: BrandFonts.body },
  hint: { color: Brand.textMuted, fontSize: Yazi.etiket, fontFamily: BrandFonts.body },
  big: { color: Brand.yellow, fontSize: Yazi.sayac, fontFamily: BrandFonts.heading },
  line: { color: Brand.text, fontSize: Yazi.bolum, lineHeight: 24, fontFamily: BrandFonts.heading },
  pill: { color: Brand.yellow, fontSize: Yazi.kucuk, fontFamily: BrandFonts.bodySemiBold },
  rowK: { flex: 1, color: Brand.text, fontSize: Yazi.metin, fontFamily: BrandFonts.body },
  rowV: { color: Brand.text, fontSize: Yazi.metin, fontFamily: BrandFonts.bodySemiBold },
});
