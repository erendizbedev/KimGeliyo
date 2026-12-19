import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, PrimaryButton, Screen } from '@/components/drawer/brand-ui';
import { BadgeIcon } from '@/components/kimgeliyo/badge-icon';
import { Icon } from '@/components/kimgeliyo/icon';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { RankRow, usePeople } from '@/components/kimgeliyo/person';
import { SayfaBasligi, SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { SegmentTabs } from '@/components/kimgeliyo/segment-tabs';
import { Sheet } from '@/components/kimgeliyo/sheet';
import { IlerlemeCubugu, IlerlemeHalkasi, YeniKart } from '@/components/kimgeliyo/yeni-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { topAttendees, topOrganizers, type Ranked } from '@/lib/activity';
import { useAuth } from '@/lib/auth';
import { BADGES } from '@/lib/badges';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { myInvite } from '@/lib/kimgeliyo-service';
import { SCORE_RULES } from '@/lib/social-score';

const pts = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

/** [kısa ad, açıklama (dokununca alt pencerede), puan, işaret] */
const RULES: [string, string, string, number][] = [
  ['Katılıyorum deyip gelmek', '"Katılıyorum" deyip gelmek (Evde · Dışarıda · Hareket · Büyük gün)', '+10…+25', 1],
  ['Rozet çarpanı', 'Rozet çarpanı: Sözüne Sadık · Kesin Gelir · Gerçek Dost · Ortamın Arananı', 'x1,25…x2', 1],
  ['Organizatör bonusu', 'Organizatör: etkinlik puanı + gelen kişi başı +2 + katılım bonusu (%70 +5, %90 +10)', '+', 1],
  ['Organizatör yoğunluğu', 'Organizatör yoğunluk çarpanı: 5–9 kişi geldi x2, 10 ve üstü x3', 'x2…x3', 1],
  ...([
    ['Mazeretle katılamamak', 'Mazeretini yazarak "Katılamıyorum" demek', SCORE_RULES.declinedWithExcuse],
    ['Mazeretsiz katılamamak', 'Mazeretsiz "Katılamıyorum"', SCORE_RULES.declinedNoExcuse],
    ['Söz verip gelmemek', '"Katılıyorum" deyip gelmemek (çarpılmaz)', SCORE_RULES.brokePromise],
  ] as const).map(([k, t, n]): [string, string, string, number] => [k, t, pts(n), n]),
];

type Sekme = 'rozet' | 'sira' | 'kural';

/** Sosyal puan, rozetler, sıralama ve kurallar (yeni-1 tasarım 15): puan ve rozetler sunucudan (GET /me/stats). Kaydırma yok; sekmeler içeriği değiştirir. */
export default function SosyalPuanScreen() {
  const { events, myStats, myStatsError, refreshStats, refreshEvents } = useKimGeliyo();
  const { session } = useAuth();
  const person = usePeople();
  const now = useNow(60_000);
  const [sekme, setSekme] = useState<Sekme>('rozet');
  const [sira, setSira] = useState<'katilan' | 'duzenleyen'>('katilan');
  const [acik, setAcik] = useState<{ baslik: string; metin: string } | null>(null);
  useFocusEffect(
    useCallback(() => {
      void refreshStats();
      void refreshEvents();
    }, [refreshStats, refreshEvents]),
  );

  if (!myStats) {
    return (
      <Screen sigdir header={<AppHeader />} footer={<SiteYazisi />}>
        <SayfaBasligi alt="Sözünü tut, puanın büyüsün.">Sosyal Puan</SayfaBasligi>
        {myStatsError ? <LoadError message={myStatsError} onRetry={refreshStats} testID="sosyal-puan-hata" /> : <Body>Yükleniyor…</Body>}
      </Screen>
    );
  }

  const stats = myStats.stats;
  const earned = myStats.badges;
  const next = myStats.nextBadge;
  const earnedKeys = new Set(earned.map((b) => b.key));
  const all = [...BADGES, ...earned.filter((b) => !BADGES.some((x) => x.key === b.key))].slice(0, 4);
  const progress = next ? Math.min(1, stats.score / Math.max(1, next.minScore)) : 1;
  const kalan = next ? next.minScore - stats.score : 0;

  // Yanıt bekleyen en yakın davet (alışkanlık döngüsü: puan kazanmanın yolu).
  const me = session?.userId ?? '';
  const bekleyen = events
    .filter((e) => !e.closedAt && Date.parse(e.startsAt) > now && myInvite(e, me)?.rsvp === 'pending')
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];

  const rankList = (list: Ranked[], unit: string) =>
    list.length ? (
      list.slice(0, 4).map((r, i) => {
        const p = person(r.id);
        return p ? <RankRow key={r.id} rank={i + 1} person={p} count={r.count} unit={unit} /> : null;
      })
    ) : (
      <Body>Henüz etkinlik yok.</Body>
    );

  return (
    <Screen
      sigdir
      header={<AppHeader />}
      footer={
        <View style={{ gap: Bosluk.b4 }}>
          {bekleyen ? (
            <PrimaryButton label="Yanıt ver, puan kazan" onPress={() => router.push({ pathname: '/etkinlik/[id]', params: { id: bekleyen.id } })} />
          ) : (
            <PrimaryButton label="Buluşma kur, puan kazan" onPress={() => router.push('/yeni-etkinlik')} />
          )}
          <SiteYazisi />
        </View>
      }>
      <SayfaBasligi alt="Sözünü tut, puanın büyüsün.">Sosyal Puan</SayfaBasligi>

      <YeniKart style={styles.ust}>
        <View accessibilityLabel={`Sosyal puanın ${stats.score}`}>
          <IlerlemeHalkasi oran={progress} boy={128} kalinlik={10}>
            <Text testID="sosyal-puan-deger" style={styles.score} maxFontSizeMultiplier={1.2}>
              {stats.score}
            </Text>
            <Text style={styles.scoreL}>puan</Text>
          </IlerlemeHalkasi>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.kucukMuted}>Gelme oranı</Text>
          <Text style={styles.oran} maxFontSizeMultiplier={1.2}>
            %{Math.round(stats.keepRate * 100)}
          </Text>
          <View style={styles.ayrac} />
          <Text style={styles.kucukMuted}>{next ? 'Sonraki rozet' : 'Rozetler'}</Text>
          <View style={styles.sonraki}>
            {next ? <BadgeIcon badgeKey={next.key} earned={false} size={24} /> : null}
            <Text style={styles.sonrakiAd} numberOfLines={1}>
              {next ? next.name : 'Hepsi sende!'}
            </Text>
          </View>
          {next ? (
            <Text style={styles.kalan} numberOfLines={2}>
              {kalan > 0 ? `${kalan} puan kaldı` : 'Puan yeterli; diğer koşul eksik'}
            </Text>
          ) : null}
        </View>
      </YeniKart>

      <View style={{ marginTop: Bosluk.b16 }}>
        <SegmentTabs
          testID="puan-sekmeler"
          variant="yeni"
          value={sekme}
          onChange={setSekme}
          options={[
            { key: 'rozet', label: 'Rozetler', testID: 'puan-sekme-rozet' },
            { key: 'sira', label: 'Sıralama', testID: 'puan-sekme-sira' },
            { key: 'kural', label: 'Kurallar', testID: 'puan-sekme-kural' },
          ]}
        />
      </View>

      <View style={styles.icerik}>
        {sekme === 'rozet' ? (
          <View style={styles.karolar}>
            {all.map((b) => {
              const on = earnedKeys.has(b.key);
              const sirada = !on && next?.key === b.key;
              return (
                <Pressable
                  key={b.key}
                  onPress={() => setAcik({ baslik: b.name, metin: b.condition })}
                  accessibilityRole="button"
                  accessibilityLabel={`${b.name}: ${on ? 'alındı' : sirada ? `${stats.score} / ${b.minScore} puan` : 'kilitli'}. ${b.condition}`}
                  style={({ pressed }) => [styles.karo, sirada && styles.karoSirada, pressed && { opacity: 0.8 }]}>
                  <View style={styles.karoUst}>
                    <View style={!on && !sirada ? { opacity: 0.45 } : undefined}>
                      <BadgeIcon badgeKey={b.key} earned={on || sirada} size={44} />
                    </View>
                    <Text style={[styles.karoDurum, { color: on ? Brand.success : sirada ? Brand.yellow : Brand.textFaint }]} numberOfLines={1}>
                      {on ? 'Alındı' : sirada ? `${stats.score}/${b.minScore}` : 'Kilitli'}
                    </Text>
                  </View>
                  <Text style={[styles.karoAd, !on && !sirada && { color: Brand.textMuted }]} numberOfLines={1}>
                    {b.name}
                  </Text>
                  {sirada ? <IlerlemeCubugu oran={progress} kalinlik={5} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : sekme === 'sira' ? (
          <View>
            <View style={styles.miniSegment}>
              {(
                [
                  ['katilan', 'Katılanlar'],
                  ['duzenleyen', 'Düzenleyenler'],
                ] as const
              ).map(([k, l]) => (
                <Pressable
                  key={k}
                  onPress={() => setSira(k)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: sira === k }}
                  hitSlop={6}
                  style={[styles.miniBtn, sira === k && styles.miniOn]}>
                  <Text style={[styles.miniYazi, sira === k && { color: Brand.text }]}>{l}</Text>
                </Pressable>
              ))}
            </View>
            {sira === 'katilan' ? rankList(topAttendees(events, 4, now), 'katılım') : rankList(topOrganizers(events, 4), 'etkinlik')}
            <Text style={[styles.kucukMuted, { marginTop: Bosluk.b8 }]}>Birlikte olduğun etkinliklerden.</Text>
          </View>
        ) : (
          <View>
            <Text style={[styles.kucukMuted, { marginBottom: Bosluk.b4 }]}>Herkes {SCORE_RULES.start} puanla başlar. Satıra dokun, ayrıntıyı gör.</Text>
            {RULES.map(([k, t, label, n]) => (
              <Pressable key={k} onPress={() => setAcik({ baslik: k, metin: t })} accessibilityRole="button" accessibilityLabel={`${t}: ${label}`} style={({ pressed }) => [styles.rule, pressed && { opacity: 0.75 }]}>
                <Text style={styles.ruleText} numberOfLines={1}>
                  {k}
                </Text>
                <Text style={[styles.pts, { color: n > 0 ? Brand.yellow : n < 0 ? Brand.danger : Brand.textMuted }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <Sheet visible={!!acik} title={acik?.baslik ?? ''} onClose={() => setAcik(null)}>
        <View style={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b12, flexDirection: 'row', gap: Bosluk.b10 }}>
          <Icon name="info" size={18} color={Brand.textMuted} />
          <Body style={{ flex: 1, fontSize: Yazi.metin, lineHeight: 20 }}>{acik?.metin ?? ''}</Body>
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  ust: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b16, marginTop: Bosluk.b16 },
  score: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: 48, color: Brand.text },
  scoreL: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  kucukMuted: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  oran: { fontFamily: BrandFonts.display, fontSize: Yazi.sayac, lineHeight: 36, color: Brand.text },
  ayrac: { height: 1, backgroundColor: Brand.line, marginVertical: Bosluk.b8 },
  sonraki: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, marginTop: Bosluk.b4 },
  sonrakiAd: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  kalan: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.yellow, marginTop: Bosluk.b4 },
  icerik: { marginTop: Bosluk.b12, minHeight: 300 },
  karolar: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10 },
  karo: { width: '48%', flexGrow: 1, minHeight: 138, justifyContent: 'space-between', gap: Bosluk.b8, padding: Bosluk.b14, borderRadius: Kose.k20, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface },
  karoSirada: { borderColor: Brand.yellowDark, backgroundColor: Brand.premiumSurface },
  karoUst: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Bosluk.b6 },
  karoDurum: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin },
  karoAd: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  miniSegment: { flexDirection: 'row', gap: Bosluk.b8, marginBottom: Bosluk.b4 },
  miniBtn: { minHeight: 36, paddingHorizontal: Bosluk.b14, borderRadius: Kose.k12, borderWidth: 1, borderColor: Brand.line, justifyContent: 'center' },
  miniOn: { backgroundColor: Brand.surfaceRaised, borderColor: Brand.yellowDark },
  miniYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.textMuted },
  rule: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: Brand.line, gap: Bosluk.b12 },
  ruleText: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.text },
  pts: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin },
});
