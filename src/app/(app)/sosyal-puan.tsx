import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect } from 'react-native-svg';

import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { TonluIkonKutu, type SevdigimIkonAdi } from '@/components/drawer/sevdigim-ikon';
import { BadgeIcon } from '@/components/kimgeliyo/badge-icon';
import { Icon } from '@/components/kimgeliyo/icon';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { RankRow, usePeople } from '@/components/kimgeliyo/person';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { Sheet } from '@/components/kimgeliyo/sheet';
import {
  BolumBasligi,
  EtkinlikIkonu,
  GradyanDugme,
  GradyanKenarKart,
  GradyanYazi,
  Hap,
  Kart,
  pastelDuraklar,
  SayfaBasligi,
  SegmentHap,
  useSvgId,
} from '@/components/sevdigim';
import { Brand, BrandFonts, PASTEL_TON, type PastelTon } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { topAttendees, topOrganizers, type Ranked } from '@/lib/activity';
import { useAuth } from '@/lib/auth';
import { BADGES } from '@/lib/badges';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { myInvite } from '@/lib/kimgeliyo-service';
import { attendeeDelta, SCORE_RULES } from '@/lib/social-score';

const pts = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

type Kural = { k: string; t: string; label: string; n: number; ikon: SevdigimIkonAdi; ton: PastelTon };

/** Kısa ad, açıklama (dokununca alt pencerede), puan, işaret, ikon ve ton (Tasarım 54 "Nasıl puan kazanırım?"). */
const RULES: Kural[] = [
  { k: 'Etkinliğe katıl', t: '"Katılıyorum" deyip gelmek (Evde · Dışarıda · Hareket · Büyük gün)', label: '+10…+25', n: 1, ikon: 'tik', ton: 'nane' },
  { k: 'Etkinlik oluştur', t: 'Organizatör: etkinlik puanı + gelen kişi başı +2 + katılım bonusu (%70 +5, %90 +10)', label: '+', n: 1, ikon: 'arti', ton: 'lavanta' },
  { k: 'Kalabalık topla', t: 'Organizatör yoğunluk çarpanı: 5–9 kişi geldi x2, 10 ve üstü x3', label: 'x2…x3', n: 1, ikon: 'arkadaslar', ton: 'seftali' },
  { k: 'Rozet çarpanı', t: 'Rozet çarpanı: Sözüne Sadık · Kesin Gelir · Gerçek Dost · Ortamın Arananı', label: 'x1,25…x2', n: 1, ikon: 'yildiz', ton: 'mavi' },
  ...(
    [
      ['Mazeretle katılamamak', 'Mazeretini yazarak "Katılamıyorum" demek', SCORE_RULES.declinedWithExcuse, 'saat', 'mavi'],
      ['Mazeretsiz katılamamak', 'Mazeretsiz "Katılamıyorum"', SCORE_RULES.declinedNoExcuse, 'carpi', 'pembe'],
      ['Söz verip gelmemek', '"Katılıyorum" deyip gelmemek (çarpılmaz)', SCORE_RULES.brokePromise, 'carpi', 'pembe'],
    ] as const
  ).map(([k, t, n, ikon, ton]): Kural => ({ k, t, label: pts(n), n, ikon, ton })),
];

const GUN = 86_400_000;

/** "Bugün", "Dün" ya da "12 Ara". */
function gunYazisi(iso: string, now: number) {
  const d = new Date(iso);
  const bugun = new Date(now);
  bugun.setHours(0, 0, 0, 0);
  const fark = Math.floor((bugun.getTime() - new Date(d).setHours(0, 0, 0, 0)) / GUN);
  if (fark <= 0) return 'Bugün';
  if (fark === 1) return 'Dün';
  if (fark < 7) return d.toLocaleDateString('tr-TR', { weekday: 'long' });
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}

/** İlerleme çubuğu: öne çıkan puan kartında pastel gradyan; `duz` iken (rozet karosu) sade lavanta (Madde 3). */
function GradyanCubuk({ oran, duz }: { oran: number; duz?: boolean }) {
  const id = useSvgId('cubuk');
  const yuzde = `${Math.round(Math.max(0.04, Math.min(1, oran)) * 100)}%`;
  return (
    <View style={styles.cubuk} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(oran * 100) }}>
      <View style={{ width: yuzde as `${number}%`, height: '100%' }}>
        {duz ? (
          <View style={styles.cubukDuz} />
        ) : (
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
              {pastelDuraklar()}
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width="100%" height="100%" rx={8} ry={8} fill={`url(#${id})`} />
        </Svg>
        )}
      </View>
    </View>
  );
}


/** Sosyal puan (Sevdiğim Tasarım 54): puan kartı, kurallar, son puanlar, rozetler, sıralama. Puan ve rozetler sunucudan (GET /me/stats). */
export default function SosyalPuanScreen() {
  const { events, myStats, myStatsError, refreshStats, refreshEvents } = useKimGeliyo();
  const { session } = useAuth();
  const person = usePeople();
  const now = useNow(60_000);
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
      <Screen header={<AppHeader />}>
        <SayfaBasligi baslik="Sosyal Puan" alt="Sözünü tut, puanın büyüsün." />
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

  // Son puanlar: kapanmış etkinliklerde yanıtının taban puanı (rozet çarpanı hariç).
  const sonPuanlar = events
    .filter((e) => !!e.closedAt && e.ownerId !== me)
    .map((e) => ({ e, d: attendeeDelta(e.attendees?.[me], true, e.reason) }))
    .filter((x) => x.d !== 0)
    .sort((a, b) => Date.parse(b.e.startsAt) - Date.parse(a.e.startsAt))
    .slice(0, 3);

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
    <Screen header={<AppHeader />}>
      <SayfaBasligi baslik="Sosyal Puan" />

      <GradyanKenarKart dolgu={Bosluk.b20}>
        <View style={styles.puanKart} accessibilityLabel={`Sosyal puanın ${stats.score}`}>
          <Text style={styles.toplam}>Toplam puanın</Text>
          <GradyanYazi boyut={Yazi.devSayi + 24} testID="sosyal-puan-deger">
            {stats.score.toLocaleString('tr-TR')}
          </GradyanYazi>
          <Text style={styles.seviye} numberOfLines={2}>
            Gelme oranı %{Math.round(stats.keepRate * 100)}
            {next ? ` · ${next.name}` : ' · Tüm rozetler'}
          </Text>
          <GradyanCubuk oran={progress} />
          <Text style={styles.kalan} numberOfLines={2}>
            {next ? (kalan > 0 ? `${next.name} için ${kalan} puan kaldı` : 'Puan yeterli; diğer koşul eksik') : 'Bütün rozetler sende!'}
          </Text>
        </View>
      </GradyanKenarKart>

      <View testID="puan-sekme-kural">
        <BolumBasligi baslik="Nasıl puan kazanırım?" />
      </View>
      <Kart dolgu={Bosluk.b6}>
        {RULES.map((r, i) => (
          <Pressable
            key={r.k}
            onPress={() => setAcik({ baslik: r.k, metin: r.t })}
            accessibilityRole="button"
            accessibilityLabel={`${r.k}: ${r.label}`}
            accessibilityHint="Ayrıntıyı gösterir"
            style={({ pressed }) => [styles.kural, i > 0 && styles.kuralCizgi, pressed && { opacity: 0.75 }]}>
            <TonluIkonKutu ad={r.ikon} ton={r.ton} boyut={44} />
            <Text style={styles.kuralYazi} numberOfLines={2}>
              {r.k}
            </Text>
            <Hap etiket={r.label} ton={r.n < 0 ? 'pembe' : r.ton} style={styles.hapOrta} />
          </Pressable>
        ))}
      </Kart>
      <Text style={styles.not}>Herkes {SCORE_RULES.start} puanla başlar. Satıra dokun, ayrıntıyı gör.</Text>

      {sonPuanlar.length ? (
        <>
          <BolumBasligi baslik="Son puanların" />
          <View style={styles.liste}>
            {sonPuanlar.map(({ e, d }) => (
              <Kart key={e.id} dolgu={Bosluk.b12} onPress={() => router.push({ pathname: '/etkinlik/[id]', params: { id: e.id } })} etiket={`${e.title}, ${pts(d)} puan`}>
                <View style={styles.son}>
                  <EtkinlikIkonu reason={e.reason} boyut={56} />
                  <View style={styles.sonOrta}>
                    <Text style={styles.sonBaslik} numberOfLines={1}>
                      {e.title}
                    </Text>
                    <Text style={styles.sonAlt}>{gunYazisi(e.startsAt, now)}</Text>
                  </View>
                  {d > 0 ? (
                    <Text style={styles.arti}>{pts(d)}</Text>
                  ) : (
                    <Text style={styles.eksi}>{pts(d)}</Text>
                  )}
                </View>
              </Kart>
            ))}
          </View>
          <Text style={styles.not}>Rozet çarpanı hariç taban puan.</Text>
        </>
      ) : null}

      <View testID="puan-sekme-rozet">
        <BolumBasligi baslik="Rozetler" />
      </View>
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
              style={({ pressed }) => [styles.karo, sirada && styles.karoSirada, pressed && { backgroundColor: Brand.surfaceRaised }]}>
              <View style={styles.karoUst}>
                <View style={!on && !sirada ? { opacity: 0.45 } : undefined}>
                  <BadgeIcon badgeKey={b.key} earned={on || sirada} size={44} />
                </View>
                <Hap etiket={on ? 'Alındı' : sirada ? `${stats.score}/${b.minScore}` : 'Kilitli'} ton={on ? 'nane' : sirada ? 'lavanta' : 'pembe'} />
              </View>
              <Text style={[styles.karoAd, !on && !sirada && { color: Brand.textMuted }]} numberOfLines={1}>
                {b.name}
              </Text>
              {sirada ? <GradyanCubuk oran={progress} duz /> : null}
            </Pressable>
          );
        })}
      </View>

      <View testID="puan-sekme-sira">
        <BolumBasligi baslik="Sıralama" />
      </View>
      <SegmentHap
        secenekler={[
          { anahtar: 'katilan', etiket: 'Katılanlar' },
          { anahtar: 'duzenleyen', etiket: 'Düzenleyenler' },
        ]}
        secili={sira}
        onSec={(k) => setSira(k as 'katilan' | 'duzenleyen')}
      />
      <Kart dolgu={Bosluk.b8} style={{ marginTop: Bosluk.b12 }}>
        {sira === 'katilan' ? rankList(topAttendees(events, 4, now), 'katılım') : rankList(topOrganizers(events, 4), 'etkinlik')}
      </Kart>
      <Text style={styles.not}>Birlikte olduğun etkinliklerden.</Text>

      <GradyanDugme
        style={{ marginTop: Bosluk.b20 }}
        etiket={bekleyen ? 'Yanıt ver, puan kazan' : 'Buluşma kur, puan kazan'}
        onPress={() => (bekleyen ? router.push({ pathname: '/etkinlik/[id]', params: { id: bekleyen.id } }) : router.push('/yeni-etkinlik'))}
      />
      <SiteYazisi />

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
  puanKart: { alignItems: 'center', gap: Bosluk.b8 },
  toplam: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.bolum, color: Brand.text },
  seviye: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum + 2, color: Brand.text, textAlign: 'center' },
  cubuk: { alignSelf: 'stretch', height: 16, borderRadius: Kose.k8, backgroundColor: Brand.surfaceRaised, borderWidth: 1, borderColor: Brand.line, overflow: 'hidden', marginTop: Bosluk.b4 },
  kalan: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text, textAlign: 'center' },
  kural: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, minHeight: 64, paddingHorizontal: Bosluk.b10, paddingVertical: Bosluk.b8 },
  kuralCizgi: { borderTopWidth: 1, borderTopColor: Brand.line },
  hapOrta: { alignSelf: 'center' },
  kuralYazi: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.bolum - 1, color: Brand.text },
  not: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b8 },
  liste: { gap: Bosluk.b10 },
  son: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  sonOrta: { flex: 1, minWidth: 0, gap: Bosluk.b2 },
  sonBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum - 1, color: Brand.text },
  sonAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.textMuted },
  cubukDuz: { flex: 1, borderRadius: Kose.k8, backgroundColor: Brand.lavanta },
  arti: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayac, color: Brand.lavanta },
  eksi: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayac, color: PASTEL_TON.pembe.renk },
  karolar: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10 },
  karo: { width: '47%', flexGrow: 1, minHeight: 138, justifyContent: 'space-between', gap: Bosluk.b8, padding: Bosluk.b14, borderRadius: Kose.k24, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface },
  karoSirada: { borderColor: Brand.lavanta },
  karoUst: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Bosluk.b6 },
  karoAd: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
});
