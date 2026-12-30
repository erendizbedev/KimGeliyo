import { Image } from 'expo-image';
import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient } from 'react-native-svg';

import { BadgeIcon } from '@/components/kimgeliyo/badge-icon';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { EtkinlikIkonu, GradyanKenarKart, GradyanYazi, HarfAvatar, OkIsareti, pastelDuraklar, useSvgId } from '@/components/sevdigim';
import { Brand, BrandFonts, PASTEL_TON, TOUCH_MIN, type PastelTon } from '@/constants/brand';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { HISTORY_LABELS, type HistoryItem, type HistoryStatus } from '@/lib/activity';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { BADGES, type BadgeRule, type StatsView } from '@/lib/badges';
import { formatTrDay } from '@/lib/date-utils';

/**
 * Sevdiğim Tasarım 50/52 ortak parçaları (Profil, kişi profili, Arkadaşlar, Bildirimler):
 * fotoğraflı/baş harfli avatar, küçük pastel hap düğme, ortalanmış profil kahramanı, gradyan kenarlı sayı kartı,
 * rozet sırası ve geçmiş etkinlik zaman akışı.
 */

/** Fotoğraf varsa yuvarlak fotoğraf, yoksa pastel baş harf dairesi. */
export function KisiAvatar({ ad, url, boyut = 44 }: { ad: string; url?: string | null; boyut?: number }) {
  if (url && /^https:\/\//i.test(url)) {
    const b = boyut * ETKIN_OLCEK;
    return <Image source={{ uri: url }} style={{ width: b, height: b, borderRadius: b / 2 }} accessibilityIgnoresInvertColors />;
  }
  return <HarfAvatar ad={ad} boyut={boyut} />;
}

/**
 * Düğme ikonu: View içinde, böylece web'de düğmenin mutlak konumlu gradyan dolgusunun altında kalmaz.
 * GradyanDugme / CizgiDugme `ikon` alanına verilir.
 */
export function DugmeIkonu({ ad, renk = Brand.koyuYazi }: { ad: IconName; renk?: string }) {
  return (
    <View>
      <Icon name={ad} size={Ikon.orta * ETKIN_OLCEK} color={renk} strokeWidth={2.4} />
    </View>
  );
}

/**
 * Küçük hap düğme (tasarım 50 "Davet et"): koyu tonlu zemin, pastel kenar ve yazı. 48 dp dokunma alanı.
 * `sade`: satır içi ikincil eylem (iyileştirme Madde 3): koyu yüzey, ince belirgin kenar, açık yazı; pastel/gradyan yok.
 */
export function HapDugme({
  etiket,
  onPress,
  testID,
  a11y,
  ton = 'lavanta',
  ikon,
  kapali,
  sade,
}: {
  etiket: string;
  onPress?: () => void;
  testID?: string;
  a11y?: string;
  ton?: PastelTon;
  ikon?: IconName;
  kapali?: boolean;
  sade?: boolean;
}) {
  const t = sade ? { renk: Brand.text, zemin: Brand.surface, kenar: Brand.kenarGuclu } : { ...PASTEL_TON[ton], kenar: `${PASTEL_TON[ton].renk}80` };
  return (
    <Pressable
      testID={testID}
      onPress={kapali ? undefined : onPress}
      disabled={kapali}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? etiket}
      accessibilityState={{ disabled: !!kapali }}
      style={({ pressed }) => [styles.hap, { backgroundColor: t.zemin, borderColor: t.kenar }, sade && styles.hapSade, pressed && { opacity: 0.75 }, kapali && { opacity: 0.6 }]}>
      {ikon ? <Icon name={ikon} size={Ikon.kucuk * ETKIN_OLCEK} color={t.renk} strokeWidth={2.6} /> : null}
      <Text style={[styles.hapYazi, { color: t.renk }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {etiket}
      </Text>
    </Pressable>
  );
}

/** Pastel gradyan halkalı büyük avatar (tasarım 52). */
export function HalkaliAvatar({ ad, url, boyut }: { ad: string; url?: string | null; boyut: number }) {
  const id = useSvgId('profilHalka');
  const b = boyut * ETKIN_OLCEK;
  const k = 3;
  if (!url || !/^https:\/\//i.test(url)) return <HarfAvatar ad={ad} boyut={boyut} halka />;
  return (
    <View style={{ width: b, height: b, borderRadius: b / 2, backgroundColor: Brand.surface, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={b} height={b} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            {pastelDuraklar()}
          </LinearGradient>
        </Defs>
        <Circle cx={b / 2} cy={b / 2} r={b / 2 - k / 2} stroke={`url(#${id})`} strokeWidth={k} fill="none" />
      </Svg>
      <Image source={{ uri: url }} style={{ width: b - 12, height: b - 12, borderRadius: (b - 12) / 2 }} accessibilityIgnoresInvertColors />
    </View>
  );
}

/** Ortalanmış profil başı: halkalı avatar (isteğe bağlı dokunulur), ad, lavanta @kullanıcı adı, gri hakkında, altında ek parça. */
export function ProfilKahraman({
  ad,
  kullanici,
  kullaniciEk,
  bio,
  url,
  onAvatar,
  avatarEtiket,
  avatarTestID,
  avatarEk,
  ek,
  adTestID,
  bioTestID,
}: {
  ad: string;
  kullanici?: string | null;
  /** Kullanıcı adının yanında gri kısa bilgi (ör. "1.284 takipçi"). */
  kullaniciEk?: string | null;
  bio?: string | null;
  url?: string | null;
  onAvatar?: () => void;
  avatarEtiket?: string;
  avatarTestID?: string;
  avatarEk?: ReactNode;
  ek?: ReactNode;
  adTestID?: string;
  bioTestID?: string;
}) {
  const avatar = (
    <View>
      <HalkaliAvatar ad={ad} url={url} boyut={76} />
      {avatarEk}
    </View>
  );
  return (
    <View style={styles.kahraman} testID="profil-kimlik">
      {onAvatar ? (
        <Pressable testID={avatarTestID} onPress={onAvatar} accessibilityRole="button" accessibilityLabel={avatarEtiket} hitSlop={6}>
          {avatar}
        </Pressable>
      ) : (
        avatar
      )}
      <Text style={styles.ad} numberOfLines={2} testID={adTestID} maxFontSizeMultiplier={1.15}>
        {ad}
      </Text>
      {kullanici ? (
        <Text style={styles.kullanici} numberOfLines={2} maxFontSizeMultiplier={1.3}>
          @{kullanici}
          {kullaniciEk ? <Text style={styles.kullaniciEk}> · {kullaniciEk}</Text> : null}
        </Text>
      ) : null}
      {bio ? (
        <Text style={styles.bio} testID={bioTestID} maxFontSizeMultiplier={1.3}>
          {bio}
        </Text>
      ) : null}
      {ek}
    </View>
  );
}

export type SayiOgesi = { n: number | null; etiket: string; onPress?: () => void; testID?: string; a11y?: string };

/** Gradyan kenarlı sayı kartı: sütunlar ince çizgiyle ayrılır, sayılar pastel gradyan. */
export function SayiKarti({ ogeler, testID }: { ogeler: SayiOgesi[]; testID?: string }) {
  return (
    <GradyanKenarKart dolgu={Bosluk.b8} parilti={false} style={styles.sayiKart} testID={testID}>
      <View style={styles.sayiSatir}>
        {ogeler.map((o, i) => {
          const ic = (
            <>
              <GradyanYazi boyut={26}>{o.n == null ? '–' : o.n.toLocaleString('tr-TR')}</GradyanYazi>
              <Text style={styles.sayiEtiket} numberOfLines={2} maxFontSizeMultiplier={1.2}>
                {o.etiket}
              </Text>
            </>
          );
          return (
            <Fragment key={o.etiket}>
              {i > 0 ? <View style={styles.sayiAyrac} /> : null}
              {o.onPress ? (
                <Pressable
                  testID={o.testID}
                  onPress={o.onPress}
                  accessibilityRole="button"
                  accessibilityLabel={o.a11y ?? `${o.n ?? '-'} ${o.etiket}`}
                  style={({ pressed }) => [styles.sayi, pressed && { opacity: 0.7 }]}>
                  {ic}
                </Pressable>
              ) : (
                <View style={styles.sayi} testID={o.testID} accessible accessibilityLabel={o.a11y ?? `${o.n ?? '-'} ${o.etiket}`}>
                  {ic}
                </View>
              )}
            </Fragment>
          );
        })}
      </View>
    </GradyanKenarKart>
  );
}

/** Rozetin eksik kalan koşulları: ["15 puan", "2 katılım"]. Boşsa yalnız sunucunun hesabı bekleniyor. */
function rozetEksikleri(b: BadgeRule, { stats: s }: StatsView): string[] {
  const sozTutma = s.kept + s.broke > 0 && s.keepRate < b.minKeepRate;
  return [
    b.minScore > s.score ? `${b.minScore - s.score} puan` : null,
    b.minKept > s.kept ? `${b.minKept - s.kept} katılım` : null,
    b.minOrganizers > s.organizers ? `${b.minOrganizers - s.organizers} farklı kişinin daveti` : null,
    b.minInvited > s.invited ? `${b.minInvited - s.invited} davet` : null,
    b.minOrganized > s.organized ? `${b.minOrganized - s.organized} etkinlik kurman` : null,
    sozTutma ? `%${Math.round(b.minKeepRate * 100)} söz tutma` : null,
  ].filter((x) => x !== null);
}

const veIle = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ve ${l[l.length - 1]}`);

/**
 * Rozetler (tasarım 52): beş rozet, üçlü sırada, gradyan halkada, adı iki dengeli satırda; kazanılmayan kilitli.
 * `onPress` verilirse (kendi profilin) rozete dokununca alttaki satır o rozet için ne gerektiğini yazar
 * (başta sıradaki rozet); satıra dokununca Sosyal puan açılır.
 */
export function RozetSirasi({ view, onPress, testID }: { view: StatsView | null; onPress?: () => void; testID?: string }) {
  const [secili, setSecili] = useState<string | null>(null);
  const kazanilan = new Set(view?.badges.map((b) => b.key));
  const siradaki = view?.nextBadge ?? BADGES.find((b) => !kazanilan.has(b.key)) ?? null;
  const bilgi = BADGES.find((b) => b.key === secili) ?? siradaki;
  const gosterilen = onPress && view ? (bilgi?.key ?? null) : null;

  let baslik = 'Bütün rozetler sende!';
  let aciklama = 'Sosyal puanının ayrıntısını gör.';
  if (view && bilgi) {
    const eksik = rozetEksikleri(bilgi, view);
    baslik = kazanilan.has(bilgi.key) ? `${bilgi.name} senin` : bilgi.key === siradaki?.key ? `Sıradaki: ${bilgi.name}` : bilgi.name;
    aciklama = kazanilan.has(bilgi.key) ? (bilgi.minOrganized ? `${bilgi.minOrganized} etkinlik kurdun.` : 'Sözünü tuttukça sende kalır.') : eksik.length ? `${veIle(eksik)} kaldı.` : 'Koşullar tamam, birazdan açılır.';
  }

  return (
    <View testID={testID}>
      <View style={styles.rozetler}>
        {BADGES.map((b) => {
          const var_ = kazanilan.has(b.key);
          const etiket = `${b.name} rozeti: ${var_ ? 'alındı' : 'henüz alınmadı'}`;
          const ic = (
            <>
              <RozetHalkasi acik={var_}>
                <BadgeIcon badgeKey={b.key} earned={var_} size={40 * ETKIN_OLCEK} />
              </RozetHalkasi>
              <Text style={[styles.rozetAd, !var_ && { color: Brand.textMuted }, gosterilen === b.key && { color: Brand.lavanta }]} maxFontSizeMultiplier={1.15}>
                {b.name.replace(' ', '\n')}
              </Text>
            </>
          );
          return onPress && view ? (
            <Pressable
              key={b.key}
              testID={`rozet-${b.key}`}
              onPress={() => setSecili(b.key)}
              accessibilityRole="button"
              accessibilityLabel={etiket}
              accessibilityHint="Bu rozet için ne gerektiğini gösterir"
              accessibilityState={{ selected: gosterilen === b.key }}
              style={({ pressed }) => [styles.rozet, pressed && { opacity: 0.75 }]}>
              {ic}
            </Pressable>
          ) : (
            <View key={b.key} style={styles.rozet} accessible accessibilityLabel={etiket}>
              {ic}
            </View>
          );
        })}
      </View>
      {onPress && view ? (
        <Pressable
          testID="profil-rozet-bilgi"
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${baslik}. ${aciklama} Sosyal puanı aç`}
          style={({ pressed }) => [styles.rozetBilgi, pressed && { backgroundColor: Brand.surfaceRaised }]}>
          <Text style={styles.rozetBilgiYazi} maxFontSizeMultiplier={1.25} accessibilityLiveRegion="polite">
            <Text style={styles.rozetBilgiAd}>{baslik}</Text> · {aciklama}
          </Text>
          <OkIsareti />
        </Pressable>
      ) : null}
    </View>
  );
}

function RozetHalkasi({ acik, children }: { acik: boolean; children: ReactNode }) {
  const id = useSvgId('rozetHalka');
  const b = 52 * ETKIN_OLCEK;
  return (
    <View style={{ width: b, height: b, borderRadius: b / 2, backgroundColor: Brand.surface, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={b} height={b} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            {pastelDuraklar(acik ? 1 : 0.35)}
          </LinearGradient>
        </Defs>
        <Circle cx={b / 2} cy={b / 2} r={b / 2 - 1.5} stroke={`url(#${id})`} strokeWidth={2.5} fill="none" />
      </Svg>
      <View>{children}</View>
    </View>
  );
}

/** Durum rengi: hap tonları (düzenledi lavanta, katıldı nane, gelmedi pembe, diğerleri şeftali/mavi). */
const DURUM_TONU: Record<HistoryStatus, PastelTon> = {
  organized: 'lavanta',
  came: 'nane',
  noShow: 'pembe',
  excused: 'seftali',
  declined: 'pembe',
  going: 'nane',
  pending: 'seftali',
  unmarked: 'mavi',
};

/** Etkinlikleri şimdiye göre ayırır: `yaklasan` en yakın önde, `gecmis` yeniden eskiye (kişi geçmişi zaten bu sırada). */
export function zamanaGoreAyir(items: readonly HistoryItem[], now: number): { yaklasan: HistoryItem[]; gecmis: HistoryItem[] } {
  const gelecekte = (x: HistoryItem) => !x.event.closedAt && Date.parse(x.event.startsAt) > now;
  return { yaklasan: items.filter(gelecekte).reverse(), gecmis: items.filter((x) => !gelecekte(x)) };
}

/**
 * Etkinlik akışı (tasarım 52): 3D ikon renkli çerçevede, ikonlar ince çizgiyle bağlı. Üstte yalnız etkinlik adı,
 * altta "14 Aralık · 18 kişi · Yer" (yer uzunsa yalnız yer kısalır). `durumGoster`: kişinin durumu renkli yazılır, yer yazılmaz.
 */
export function GecmisAkisi({ items, onOpen, durumGoster }: { items: readonly HistoryItem[]; onOpen: (id: string) => void; durumGoster?: boolean }) {
  return (
    <View testID="profil-zaman-cizelgesi">
      {items.map(({ event: e, status, excuse }, i) => {
        const t = PASTEL_TON[DURUM_TONU[status]];
        const kisi = (e.ownerId ? 1 : 0) + e.invitees.filter((x) => x.rsvp === 'going' && x.id !== e.ownerId).length;
        const yer = e.location?.name;
        const alt = `${formatTrDay(Date.parse(e.startsAt))} · ${kisi} kişi`;
        return (
          <Pressable
            key={e.id}
            onPress={() => onOpen(e.id)}
            accessibilityRole="button"
            accessibilityLabel={`${e.title}, ${[alt, yer].filter(Boolean).join(' · ')}, ${HISTORY_LABELS[status]}${excuse && status === 'excused' ? `, mazeret: ${excuse}` : ''}`}
            style={({ pressed }) => [styles.akis, pressed && { opacity: 0.75 }]}>
            <View style={styles.akisSol}>
              {i > 0 ? <View style={[styles.akisCizgi, styles.akisCizgiUst]} /> : null}
              {i < items.length - 1 ? <View style={[styles.akisCizgi, styles.akisCizgiAlt]} /> : null}
              <View style={[styles.akisCerceve, { borderColor: t.renk }]}>
                <EtkinlikIkonu reason={e.reason} boyut={40} />
              </View>
            </View>
            <View style={styles.akisYazi}>
              <Text style={styles.akisBaslik} numberOfLines={2} maxFontSizeMultiplier={1.2}>
                {e.title}
              </Text>
              <Text style={styles.akisAlt} numberOfLines={durumGoster ? 2 : 1} maxFontSizeMultiplier={1.2}>
                {alt}
                {durumGoster ? (
                  <>
                    {' · '}
                    <Text style={{ color: t.renk }}>{HISTORY_LABELS[status]}</Text>
                  </>
                ) : yer ? (
                  ` · ${yer}`
                ) : null}
              </Text>
            </View>
            <OkIsareti />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  hap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b6,
    minHeight: 40,
    paddingHorizontal: Bosluk.b16,
    borderRadius: Kose.tam,
    borderWidth: 1.5,
  },
  hapSade: { borderWidth: 1 },
  hapYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart },
  kahraman: { alignItems: 'center', gap: Bosluk.b2 },
  ad: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayac, lineHeight: 33, letterSpacing: -0.5, color: Brand.text, textAlign: 'center', marginTop: Bosluk.b4 },
  kullanici: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, lineHeight: 21, color: Brand.lavanta, textAlign: 'center' },
  kullaniciEk: { fontFamily: BrandFonts.body, color: Brand.textMuted },
  bio: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, textAlign: 'center' },
  sayiKart: { marginTop: Bosluk.b10 },
  sayiSatir: { flexDirection: 'row', alignItems: 'center' },
  sayi: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: TOUCH_MIN + 4 },
  sayiAyrac: { width: 1, height: 34, backgroundColor: Brand.line },
  sayiEtiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.text, textAlign: 'center' },
  rozetler: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: Bosluk.b12 },
  rozet: { width: '33%', alignItems: 'center', gap: Bosluk.b4 },
  rozetAd: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, lineHeight: 17, color: Brand.text, textAlign: 'center' },
  rozetBilgi: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b8,
    minHeight: TOUCH_MIN,
    marginTop: Bosluk.b8,
    paddingVertical: Bosluk.b6,
    paddingHorizontal: Bosluk.b14,
    borderRadius: Kose.k16,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  rozetBilgiYazi: { flex: 1, minWidth: 0, fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 19, color: Brand.textMuted },
  rozetBilgiAd: { fontFamily: BrandFonts.bodySemiBold, color: Brand.text },
  akis: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 56 },
  akisSol: { alignSelf: 'stretch', justifyContent: 'center' },
  akisCizgi: { position: 'absolute', left: '50%', width: 2, marginLeft: -1, backgroundColor: Brand.line },
  akisCizgiUst: { top: 0, height: '50%' },
  akisCizgiAlt: { bottom: 0, height: '50%' },
  akisCerceve: { padding: Bosluk.b2, borderRadius: Kose.k16, borderWidth: 2, backgroundColor: Brand.black },
  akisYazi: { flex: 1, minWidth: 0, paddingVertical: Bosluk.b4 },
  akisBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, lineHeight: 21, color: Brand.text },
  akisAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 19, color: Brand.textMuted },
});
