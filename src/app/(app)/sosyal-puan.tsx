import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect } from 'react-native-svg';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { TonluIkonKutu, type SevdigimIkonAdi } from '@/components/drawer/sevdigim-ikon';
import { BadgeIcon } from '@/components/kimgeliyo/badge-icon';
import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import { ListeIskelet } from '@/components/kimgeliyo/iskelet-kart';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { RankRow, usePeople } from '@/components/kimgeliyo/person';
import { Sheet } from '@/components/kimgeliyo/sheet';
import {
  BolumBasligi,
  CizgiDugme,
  EtkinlikIkonu,
  GradyanDugme,
  GradyanKenarKart,
  GradyanYazi,
  Hap,
  Kart,
  OkIsareti,
  pastelDuraklar,
  SayfaBasligi,
  SegmentHap,
  useSvgId,
} from '@/components/sevdigim';
import { Brand, BrandFonts, PASTEL_TON, type PastelTon } from '@/constants/brand';
import { Bosluk, Kose, SAYFA_KENAR } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { topAttendees, topOrganizers, type Ranked } from '@/lib/activity';
import { useAuth } from '@/lib/auth';
import { BADGES, type BadgeRule, type PersonStats } from '@/lib/badges';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { myInvite } from '@/lib/kimgeliyo-service';
import { attendeeDelta, SCORE_RULES } from '@/lib/social-score';

const pts = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

type Kural = { k: string; t: string; label: string; ikon: SevdigimIkonAdi; ton: PastelTon };

/** Kısa ad, açıklama (dokununca alt pencerede), puan, ikon ve ton (Tasarım 54 "Nasıl puan kazanırım?"). Kurallar: event-points.ts ve social-score.ts. */
const RULES: Kural[] = [
  { k: 'Etkinliğe katıl', t: '"Katılıyorum" deyip gelince kazanırsın: evde +10, dışarıda +15, spor ve doğada +20, büyük günlerde +25.', label: '+10…+25', ikon: 'tik', ton: 'nane' },
  { k: 'Etkinlik oluştur', t: 'Etkinliğin kendi puanı (+10…+25) ve gelen her kişi için +2 senin. "Katılıyorum" diyenlerin %70\'i gelirse +5, %90\'ı gelirse +10 daha.', label: '+12 ve üstü', ikon: 'arti', ton: 'lavanta' },
  { k: 'Kalabalık topla', t: 'Oluşturduğun etkinliğe 5–9 kişi gelirse puanın 2 katı, 10 ve üstü gelirse 3 katı yazılır.', label: 'x2…x3', ikon: 'arkadaslar', ton: 'seftali' },
  { k: 'Rozet kazan', t: 'Rozetin varsa katıldığın etkinliklerin puanı büyür: Sözüne Sadık x1,25, Kesin Gelir x1,5, Gerçek Dost x1,75, Ortamın Arananı x2.', label: 'x1,25…x2', ikon: 'yildiz', ton: 'mavi' },
  {
    k: 'Gelemezsen haber ver',
    t: `Mazeretini yazıp "Katılamıyorum" dersen puanın değişmez. Mazeret yazmazsan ${pts(SCORE_RULES.declinedNoExcuse)}, "Katılıyorum" deyip gelmezsen ${pts(SCORE_RULES.brokePromise)} puan.`,
    label: `0…${pts(SCORE_RULES.brokePromise)}`,
    ikon: 'saat',
    ton: 'pembe',
  },
];

/** "a, b ve c" */
const birlestir = (p: string[]) => (p.length > 1 ? `${p.slice(0, -1).join(', ')} ve ${p[p.length - 1]}` : (p[0] ?? ''));

/** Sıradaki rozete ne kaldı: puan ve rozetin öteki koşulları, sunucudan gelen sayılarla. */
function rozeteKalan(b: BadgeRule, s: PersonStats): string {
  const eksik = [
    [b.minScore - s.score, 'puan'],
    [b.minKept - s.kept, 'katılım'],
    [b.minOrganizers - s.organizers, 'farklı kişinin daveti'],
    [b.minInvited - s.invited, 'davet'],
    [b.minOrganized - s.organized, 'etkinlik kurman'],
  ] as const;
  const parca = eksik.filter(([n]) => n > 0).map(([n, ad]) => `${n} ${ad}`);
  const oran = s.kept + s.broke > 0 && s.keepRate < b.minKeepRate ? `Gelme oranı hedefi %${Math.round(b.minKeepRate * 100)}.` : '';
  if (!parca.length) return oran || 'Koşullar tamam!';
  return `${birlestir(parca)} kaldı.${oran ? ` ${oran}` : ''}`;
}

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

/** İlerleme çubuğu (puan / hedef; 0 iken boş): öne çıkan puan kartında pastel gradyan; `duz` iken (rozet karosu) sade lavanta (Madde 3). */
function GradyanCubuk({ oran, duz }: { oran: number; duz?: boolean }) {
  const id = useSvgId('cubuk');
  const yuzde = oran > 0 ? `${Math.round(Math.max(0.06, Math.min(1, oran)) * 100)}%` : '0%';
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
        <SayfaBasligi baslik="Sosyal puan" alt="Sözünü tut, puanın büyüsün." />
        {myStatsError ? <LoadError message={myStatsError} onRetry={refreshStats} testID="sosyal-puan-hata" /> : <ListeIskelet adet={5} etiket="Sosyal puanın yükleniyor" testID="sosyal-puan-iskelet" />}
      </Screen>
    );
  }

  const stats = myStats.stats;
  const earned = myStats.badges;
  const next = myStats.nextBadge;
  const earnedKeys = new Set(earned.map((b) => b.key));
  const all = [...BADGES, ...earned.filter((b) => !BADGES.some((x) => x.key === b.key))];
  const progress = next ? Math.min(1, next.minOrganized ? stats.organized / next.minOrganized : stats.score / Math.max(1, next.minScore)) : 1;
  const katildi = stats.kept + stats.broke > 0;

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
      <Kart dolgu={Bosluk.b8}>
        {list.slice(0, 4).map((r, i) => {
          const p = person(r.id);
          return p ? <RankRow key={r.id} rank={i + 1} person={p} count={r.count} unit={unit} /> : null;
        })}
      </Kart>
    ) : (
      <BosDurumKarti
        testID="sosyal-puan-sira-bos"
        ikon="users"
        baslik="Sıralama seni bekliyor"
        aciklama="Arkadaşlarınla ilk etkinliğin bitince en çok katılanlar ve düzenleyenler burada görünür."
        eylemler={<CizgiDugme etiket="Arkadaş bul" yukseklik={52} ikon="user-plus" ikonRengi={Brand.lavanta} onPress={() => router.push('/kisi-bul')} />}
      />
    );

  return (
    <Screen header={<AppHeader />}>
      <SayfaBasligi baslik="Sosyal puan" />

      <GradyanKenarKart dolgu={Bosluk.b16}>
        <View style={styles.puanKart}>
          <Text style={styles.toplam}>Toplam puanın</Text>
          <GradyanYazi boyut={Yazi.devSayi + 12} testID="sosyal-puan-deger">
            {stats.score.toLocaleString('tr-TR')}
          </GradyanYazi>
          <Text style={styles.oran}>{katildi ? `Gelme oranın %${Math.round(stats.keepRate * 100)}` : 'Henüz katıldığın etkinlik yok'}</Text>
          {next ? (
            <>
              <Pressable
                testID="sosyal-puan-hedef"
                onPress={() => setAcik({ baslik: next.name, metin: next.condition })}
                accessibilityRole="button"
                accessibilityLabel={`Sıradaki rozet: ${next.name}. ${rozeteKalan(next, stats)}`}
                accessibilityHint="Rozetin koşullarını gösterir"
                style={({ pressed }) => [styles.hedef, pressed && { opacity: 0.75 }]}>
                <BadgeIcon badgeKey={next.key} earned size={40} />
                <View style={styles.hedefOrta}>
                  <Text style={styles.hedefAd}>Sıradaki rozet: {next.name}</Text>
                  <Text style={styles.hedefAlt}>{rozeteKalan(next, stats)}</Text>
                </View>
                <OkIsareti />
              </Pressable>
              {/* Çubuk rozetin altında: gelme oranı değil, sıradaki rozete kalan yol. */}
              <GradyanCubuk oran={progress} />
            </>
          ) : (
            <Text style={styles.hedefAd}>Bütün rozetler sende!</Text>
          )}
        </View>
      </GradyanKenarKart>

      {/* Sıradaki adım: puan kazandıran tek ana düğme, kaydırmadan görünür. */}
      <GradyanDugme
        testID="sosyal-puan-eylem"
        style={styles.eylem}
        etiket={bekleyen ? 'Yanıt ver, puan kazan' : 'Etkinlik oluştur, puan kazan'}
        onPress={() => (bekleyen ? router.push({ pathname: '/etkinlik/[id]', params: { id: bekleyen.id } }) : router.push('/yeni-etkinlik'))}
      />

      <View testID="puan-sekme-kural">
        <BolumBasligi baslik="Nasıl puan kazanırım?" />
      </View>
      <Kart dolgu={Bosluk.b4}>
        {RULES.map((r, i) => (
          <Pressable
            key={r.k}
            onPress={() => setAcik({ baslik: r.k, metin: r.t })}
            accessibilityRole="button"
            accessibilityLabel={`${r.k}: ${r.label}`}
            accessibilityHint="Ayrıntıyı gösterir"
            style={({ pressed }) => [styles.kural, i > 0 && styles.kuralCizgi, pressed && { opacity: 0.75 }]}>
            <TonluIkonKutu ad={r.ikon} ton={r.ton} boyut={40} />
            <Text style={styles.kuralYazi}>{r.k}</Text>
            <Hap etiket={r.label} ton={r.ton} style={styles.hapOrta} />
            <OkIsareti />
          </Pressable>
        ))}
      </Kart>
      <Text style={styles.not}>Herkes {SCORE_RULES.start} puanla başlar.</Text>

      {sonPuanlar.length ? (
        <>
          <BolumBasligi baslik="Son puanların" />
          <View style={styles.liste}>
            {sonPuanlar.map(({ e, d }) => (
              <Kart key={e.id} dolgu={Bosluk.b12} onPress={() => router.push({ pathname: '/etkinlik/[id]', params: { id: e.id } })} etiket={`${e.title}, ${pts(d)} puan`}>
                <View style={styles.son}>
                  <EtkinlikIkonu reason={e.reason} boyut={48} />
                  <View style={styles.sonOrta}>
                    <Text style={styles.sonBaslik} numberOfLines={2}>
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
          <Text style={styles.not}>Rozet çarpanı bu sayılara eklenmedi.</Text>
        </>
      ) : null}

      <View testID="puan-sekme-rozet">
        <BolumBasligi baslik="Rozetler" />
      </View>
      <View style={styles.karolar}>
        {all.map((b) => {
          const on = earnedKeys.has(b.key);
          const sirada = !on && next?.key === b.key;
          const [deger, hedef, birim] = b.minOrganized ? [stats.organized, b.minOrganized, 'etkinlik'] : [stats.score, b.minScore, 'puan'];
          return (
            <Pressable
              key={b.key}
              onPress={() => setAcik({ baslik: b.name, metin: b.condition })}
              accessibilityRole="button"
              accessibilityLabel={`${b.name}: ${on ? 'alındı' : sirada ? `${deger} / ${hedef} ${birim}` : 'kilitli'}. ${b.condition}`}
              style={({ pressed }) => [styles.karo, sirada && styles.karoSirada, pressed && { backgroundColor: Brand.surfaceRaised }]}>
              <View style={styles.karoUst}>
                <View style={!on && !sirada ? { opacity: 0.45 } : undefined}>
                  <BadgeIcon badgeKey={b.key} earned={on || sirada} size={40} />
                </View>
                <Hap etiket={on ? 'Alındı' : sirada ? `${Math.min(deger, hedef)}/${hedef}` : `${hedef} ${birim}`} ton={on ? 'nane' : 'lavanta'} style={styles.rozetHap} />
              </View>
              <Text style={[styles.karoAd, !on && !sirada && { color: Brand.textMuted }]} numberOfLines={2}>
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
      <View style={styles.siraListe}>
        {sira === 'katilan' ? rankList(topAttendees(events, 4, now), 'katılım') : rankList(topOrganizers(events, 4), 'etkinlik')}
      </View>

      <Sheet visible={!!acik} title={acik?.baslik ?? ''} onClose={() => setAcik(null)}>
        <Text style={styles.pencere}>{acik?.metin ?? ''}</Text>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  /** Dar kartta hap kartın dışına taşmaz, yazısı küçülür. */
  rozetHap: { flexShrink: 1, minWidth: 0 },
  puanKart: { alignItems: 'center', gap: Bosluk.b6 },
  toplam: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.textMuted },
  oran: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text, textAlign: 'center' },
  cubuk: { alignSelf: 'stretch', height: 14, borderRadius: Kose.k8, backgroundColor: Brand.surfaceRaised, borderWidth: 1, borderColor: Brand.line, overflow: 'hidden', marginTop: Bosluk.b4 },
  hedef: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 52, marginTop: Bosluk.b6 },
  hedefOrta: { flex: 1, minWidth: 0, gap: Bosluk.b2 },
  hedefAd: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  hedefAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted },
  eylem: { marginTop: Bosluk.b14 },
  pencere: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.text, paddingHorizontal: SAYFA_KENAR, paddingBottom: Bosluk.b12 },
  siraListe: { marginTop: Bosluk.b10 },
  kural: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 56, paddingHorizontal: Bosluk.b10, paddingVertical: Bosluk.b6 },
  kuralCizgi: { borderTopWidth: 1, borderTopColor: Brand.line },
  hapOrta: { alignSelf: 'center' },
  kuralYazi: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  not: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b8 },
  liste: { gap: Bosluk.b10 },
  son: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  sonOrta: { flex: 1, minWidth: 0, gap: Bosluk.b2 },
  sonBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  sonAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  cubukDuz: { flex: 1, borderRadius: Kose.k8, backgroundColor: Brand.lavanta },
  arti: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfa, color: Brand.lavanta },
  eksi: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfa, color: PASTEL_TON.pembe.renk },
  karolar: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10 },
  karo: { width: '47%', flexGrow: 1, minHeight: 104, justifyContent: 'space-between', gap: Bosluk.b8, padding: Bosluk.b14, borderRadius: Kose.k24, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface },
  karoSirada: { borderColor: Brand.lavanta },
  karoUst: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Bosluk.b6 },
  karoAd: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
});
