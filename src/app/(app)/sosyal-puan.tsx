import { StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H2, Label, Screen } from '@/components/drawer/brand-ui';
import { Brand, BrandFonts } from '@/constants/brand';

// Örnek puan kuralları: kesin kurallar belirlenince güncellenecek.
const RULES: [string, number][] = [
  ['Davete zamanında yanıt', 5],
  ['"Geliyorum" deyip gelmek', 15],
  ['Organizasyon düzenlemek', 20],
  ['Mazeretini önceden bildirmek', 2],
  ['Son dakika iptal', -10],
];

const SCORE = 780;
const MAX = 1000;

export default function SosyalPuanScreen() {
  return (
    <Screen header={<AppHeader title="Sosyal Puan" />}>
      <View style={styles.top}>
        <View style={styles.ring} accessibilityLabel={`Sosyal Puan ${SCORE} / ${MAX}`}>
          <Text style={styles.score}>{SCORE}</Text>
          <Text style={styles.scoreMax}>/ {MAX}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Label>Seviye</Label>
          <Text style={styles.level}>SÖZÜNÜN ERİ</Text>
          <Body style={{ fontSize: 14, lineHeight: 20 }}>Sonraki seviyeye {MAX - SCORE} puan.</Body>
        </View>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${(SCORE / MAX) * 100}%` }]} />
      </View>

      <Body lead style={{ marginTop: 20 }}>
        Sözünü tuttukça puanın artar. Davet edenler, gelecek kişinin güvenilir olduğunu bilir.
      </Body>

      <H2>Puan nasıl kazanılır?</H2>
      {RULES.map(([text, pts]) => (
        <View key={text} style={styles.rule}>
          <Text style={styles.ruleText}>{text}</Text>
          <Text style={[styles.pts, { color: pts > 0 ? Brand.yellow : Brand.danger }]}>
            {pts > 0 ? `+${pts}` : `−${Math.abs(pts)}`}
          </Text>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 16 },
  ring: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 12,
    borderColor: Brand.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  score: { fontFamily: BrandFonts.heading, fontSize: 42, lineHeight: 48, color: Brand.yellow },
  scoreMax: { fontFamily: BrandFonts.body, fontSize: 12, color: Brand.textMuted },
  level: { fontFamily: BrandFonts.heading, fontSize: 30, color: Brand.text, marginTop: 4 },
  track: { height: 8, borderRadius: 4, backgroundColor: Brand.surfaceRaised, marginTop: 18, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: Brand.yellow },
  rule: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
    gap: 12,
  },
  ruleText: { flex: 1, fontFamily: BrandFonts.body, fontSize: 16, color: Brand.text },
  pts: { fontFamily: BrandFonts.bodySemiBold, fontSize: 16 },
});
