import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H2, Label, Screen } from '@/components/drawer/brand-ui';
import { BadgeIcon } from '@/components/kimgeliyo/badge-icon';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { BadgeList, RankRow, usePeople } from '@/components/kimgeliyo/person';
import { SayfaBasligi } from '@/components/kimgeliyo/sayfa-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { topAttendees, topOrganizers, type Ranked } from '@/lib/activity';
import { useNow } from '@/hooks/use-now';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { SCORE_RULES } from '@/lib/social-score';
import { Bosluk, Kose } from '@/constants/olcu';

const pts = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

const RULES: [string, string, number][] = [
  ['"Katılıyorum" deyip gelmek (Evde · Dışarıda · Hareket · Büyük gün)', '+10…+25', 1],
  ['Rozet çarpanı: Sözüne Sadık · Kesin Gelir · Gerçek Dost · Ortamın Arananı', 'x1,25…x2', 1],
  ['Organizatör: etkinlik puanı + gelen kişi başı +2 + katılım bonusu (%70 +5, %90 +10)', '+', 1],
  ['Organizatör yoğunluk çarpanı: 5–9 kişi geldi x2, 10 ve üstü x3', 'x2…x3', 1],
  ...([
    ['Mazeretini yazarak "Katılamıyorum" demek', SCORE_RULES.declinedWithExcuse],
    ['Mazeretsiz "Katılamıyorum"', SCORE_RULES.declinedNoExcuse],
    ['"Katılıyorum" deyip gelmemek (çarpılmaz)', SCORE_RULES.brokePromise],
  ] as const).map(([t, n]): [string, string, number] => [t, pts(n), n]),
];

/** Sosyal puan, rozetler ve sıralamalar: puan ve rozetler sunucudan (GET /me/stats). */
export default function SosyalPuanScreen() {
  const { events, myStats, myStatsError, refreshStats, refreshEvents } = useKimGeliyo();
  const person = usePeople();
  const now = useNow(60_000);
  useFocusEffect(
    useCallback(() => {
      void refreshStats();
      void refreshEvents();
    }, [refreshStats, refreshEvents]),
  );

  if (!myStats) {
    return (
      <Screen header={<AppHeader />}>
        <SayfaBasligi>Sosyal Puan</SayfaBasligi>
        {myStatsError ? <LoadError message={myStatsError} onRetry={refreshStats} testID="sosyal-puan-hata" /> : <Body>Yükleniyor…</Body>}
      </Screen>
    );
  }

  const stats = myStats.stats;
  const earned = myStats.badges;
  const next = myStats.nextBadge;
  const level = earned.length ? earned[earned.length - 1].name : 'Rozet yok';
  const target = next ? Math.max(next.minScore, stats.score) : stats.score;
  const progress = next ? Math.min(1, stats.score / next.minScore) : 1;

  const rankList = (list: Ranked[], unit: string) =>
    list.length ? (
      list.map((r, i) => {
        const p = person(r.id);
        return p ? <RankRow key={r.id} rank={i + 1} person={p} count={r.count} unit={unit} /> : null;
      })
    ) : (
      <Body>Henüz etkinlik yok.</Body>
    );

  return (
    <Screen header={<AppHeader />}>
      <SayfaBasligi>Sosyal Puan</SayfaBasligi>
      <View style={styles.top}>
        <View style={styles.ring} accessibilityLabel={`Sosyal puanın ${stats.score}`}>
          <Text testID="sosyal-puan-deger" style={styles.score} maxFontSizeMultiplier={1.2}>
            {stats.score}
          </Text>
          <Text style={styles.scoreMax}>puan</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Label>Rozetin</Label>
          <View style={styles.levelRow}>
            {earned.length ? <BadgeIcon badgeKey={earned[earned.length - 1].key} earned size={44} /> : null}
            <Text style={[styles.level, { flexShrink: 1 }]}>{level}</Text>
          </View>
          <Body style={{ fontSize: Yazi.govde, lineHeight: YaziSatir.govde }}>
            {next ? `Sıradaki rozet: ${next.name}` : 'Bütün rozetler sende!'}
          </Body>
        </View>
      </View>
      <View style={styles.track} accessibilityLabel={next ? `${next.name} için ${target} puan gerekir` : 'Tüm rozetler alındı'}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
      {next ? (
        <Body style={{ fontSize: Yazi.govde, marginTop: Bosluk.b6 }}>
          {next.minScore > stats.score ? `${next.name} için ${next.minScore - stats.score} puan daha.` : `Puan yeterli; ${next.name} için diğer koşul eksik.`}
        </Body>
      ) : null}

      <View style={styles.stats}>
        <Stat n={stats.kept} label="Geldi" />
        <Stat n={stats.broke} label="Gelmedi" />
        <Stat n={stats.organized} label="Düzenledi" />
        <Stat n={stats.invited} label="Davet" />
      </View>

      <H2>Rozetler</H2>
      <BadgeList earned={earned} showConditions />

      <H2>En çok düzenleyenler</H2>
      <Body style={{ fontSize: Yazi.govde, marginBottom: Bosluk.b4 }}>Birlikte olduğun etkinliklerden.</Body>
      {rankList(topOrganizers(events), 'etkinlik')}

      <H2>En çok katılanlar</H2>
      {rankList(topAttendees(events, 5, now), 'katılım')}

      <H2>Puan nasıl değişir?</H2>
      <Body style={{ marginBottom: Bosluk.b6 }}>Herkes {SCORE_RULES.start} puanla başlar.</Body>
      {RULES.map(([text, label, n]) => (
        <View key={text} style={styles.rule}>
          <Text style={styles.ruleText}>{text}</Text>
          <Text style={[styles.pts, { color: n > 0 ? Brand.yellow : n < 0 ? Brand.danger : Brand.textMuted }]}>{label}</Text>
        </View>
      ))}
    </Screen>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN} maxFontSizeMultiplier={1.2}>
        {n}
      </Text>
      <Text style={styles.statL} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b20, marginTop: Bosluk.b16 },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8 },
  ring: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 12,
    borderColor: Brand.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  score: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: YaziSatir.baslik, color: Brand.yellow },
  scoreMax: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  level: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: YaziSatir.baslik, color: Brand.text, marginTop: Bosluk.b4 },
  track: { height: 8, borderRadius: Kose.k4, backgroundColor: Brand.surfaceRaised, marginTop: Bosluk.b18, overflow: 'hidden' },
  fill: { height: 8, borderRadius: Kose.k4, backgroundColor: Brand.yellow },
  stats: { flexDirection: 'row', gap: Bosluk.b8, marginTop: Bosluk.b18 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: Bosluk.b10, borderRadius: Kose.k12, backgroundColor: Brand.surface, borderWidth: 1.5, borderColor: Brand.line },
  statN: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.altBaslik, color: Brand.text },
  statL: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  rule: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
    gap: Bosluk.b12,
  },
  ruleText: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.vurgu, color: Brand.text },
  pts: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu },
});
