import { Image } from 'expo-image';
import { Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient } from 'react-native-svg';

import { BadgeIcon } from '@/components/kimgeliyo/badge-icon';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { EtkinlikIkonu, GradyanKenarKart, GradyanYazi, HarfAvatar, pastelDuraklar, useSvgId } from '@/components/sevdigim';
import { Brand, BrandFonts, PASTEL_TON, TOUCH_MIN, type PastelTon } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { HISTORY_LABELS, type HistoryItem, type HistoryStatus } from '@/lib/activity';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { BADGES, type StatsView } from '@/lib/badges';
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
      <Icon name={ad} size={20 * ETKIN_OLCEK} color={renk} strokeWidth={2.4} />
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
      {ikon ? <Icon name={ikon} size={16} color={t.renk} strokeWidth={2.6} /> : null}
      <Text style={[styles.hapYazi, { color: t.renk }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {etiket}
      </Text>
    </Pressable>
  );
}

/** Pastel gradyan halkalı büyük avatar (tasarım 52). */
function HalkaliAvatar({ ad, url, boyut }: { ad: string; url?: string | null; boyut: number }) {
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
        <Text style={styles.kullanici} numberOfLines={1}>
          @{kullanici}
        </Text>
      ) : null}
      {bio ? (
        <Text style={styles.bio} numberOfLines={3} testID={bioTestID}>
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
              <Text style={styles.sayiEtiket} numberOfLines={1} maxFontSizeMultiplier={1.2}>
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

/** Bölüm başlığı (tasarım 52 "Rozetler", "Geçmiş etkinlikler"); sağda isteğe bağlı bağlantı. */
export function ProfilBolum({ baslik, sag }: { baslik: string; sag?: ReactNode }) {
  return (
    <View style={styles.bolum}>
      <Text style={styles.bolumYazi} accessibilityRole="header" numberOfLines={1}>
        {baslik}
      </Text>
      {sag}
    </View>
  );
}

/** Rozetler: dört rozet gradyan halkada, altında adı; kazanılmayan kilitli (kesikli) görünür. Dokununca ayrıntı. */
export function RozetSirasi({ view, onPress, testID }: { view: StatsView | null; onPress?: () => void; testID?: string }) {
  const kazanilan = new Set(view?.badges.map((b) => b.key));
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`Rozetler: ${view?.badges.length ? view.badges.map((b) => b.name).join(', ') : 'henüz rozet yok'}`}
      style={({ pressed }) => [styles.rozetler, pressed && { opacity: 0.8 }]}>
      {BADGES.map((b) => {
        const var_ = kazanilan.has(b.key);
        return (
          <View key={b.key} style={styles.rozet}>
            <RozetHalkasi acik={var_}>
              <BadgeIcon badgeKey={b.key} earned={var_} size={42 * ETKIN_OLCEK} />
            </RozetHalkasi>
            <Text style={[styles.rozetAd, !var_ && { color: Brand.textMuted }]} numberOfLines={2} maxFontSizeMultiplier={1.15}>
              {b.name}
            </Text>
          </View>
        );
      })}
    </Pressable>
  );
}

function RozetHalkasi({ acik, children }: { acik: boolean; children: ReactNode }) {
  const id = useSvgId('rozetHalka');
  const b = 56 * ETKIN_OLCEK;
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

/** Geçmiş etkinlikler (tasarım 52): 3D ikon renkli çerçevede, ikonlar ince çizgiyle bağlı; "Başlık · Yer", "14 Aralık · 18 kişi". */
export function GecmisAkisi({ items, onOpen, durumGoster }: { items: readonly HistoryItem[]; onOpen: (id: string) => void; durumGoster?: boolean }) {
  return (
    <View testID="profil-zaman-cizelgesi">
      {items.map(({ event: e, status, excuse }, i) => {
        const t = PASTEL_TON[DURUM_TONU[status]];
        const kisi = (e.ownerId ? 1 : 0) + e.invitees.filter((x) => x.rsvp === 'going' && x.id !== e.ownerId).length;
        const baslik = [e.title, e.location?.name].filter(Boolean).join(' · ');
        const alt = [formatTrDay(Date.parse(e.startsAt)), `${kisi} kişi`, durumGoster ? HISTORY_LABELS[status] : null].filter(Boolean).join(' · ');
        return (
          <Pressable
            key={e.id}
            onPress={() => onOpen(e.id)}
            accessibilityRole="button"
            accessibilityLabel={`${baslik}, ${alt}, ${HISTORY_LABELS[status]}${excuse && status === 'excused' ? `, mazeret: ${excuse}` : ''}`}
            style={({ pressed }) => [styles.akis, pressed && { opacity: 0.75 }]}>
            <View style={styles.akisSol}>
              {i > 0 ? <View style={[styles.akisCizgi, styles.akisCizgiUst]} /> : null}
              {i < items.length - 1 ? <View style={[styles.akisCizgi, styles.akisCizgiAlt]} /> : null}
              <View style={[styles.akisCerceve, { borderColor: t.renk }]}>
                <EtkinlikIkonu reason={e.reason} boyut={42} />
              </View>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.akisBaslik} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {baslik}
              </Text>
              <Text style={styles.akisAlt} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {alt}
              </Text>
            </View>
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
  kahraman: { alignItems: 'center', gap: Bosluk.b4, marginTop: Bosluk.b4 },
  ad: { fontFamily: BrandFonts.bold, fontSize: Yazi.baslik - 2, lineHeight: 36, letterSpacing: -0.5, color: Brand.text, textAlign: 'center', marginTop: Bosluk.b6 },
  kullanici: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.lavanta },
  bio: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 22, color: Brand.textMuted, textAlign: 'center' },
  sayiKart: { marginTop: Bosluk.b12 },
  sayiSatir: { flexDirection: 'row', alignItems: 'center' },
  sayi: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: TOUCH_MIN + 12, gap: 0 },
  sayiAyrac: { width: 1, height: 40, backgroundColor: Brand.line },
  sayiEtiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  bolum: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Bosluk.b10, marginTop: Bosluk.b20, marginBottom: Bosluk.b10 },
  bolumYazi: { flex: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.bolum + 2, letterSpacing: -0.3, color: Brand.text },
  rozetler: { flexDirection: 'row', justifyContent: 'space-between', gap: Bosluk.b4 },
  rozet: { flex: 1, alignItems: 'center', gap: Bosluk.b6 },
  rozetAd: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, lineHeight: 18, color: Brand.text, textAlign: 'center' },
  akis: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 64 },
  akisSol: { alignSelf: 'stretch', justifyContent: 'center' },
  akisCizgi: { position: 'absolute', left: '50%', width: 2, marginLeft: -1, backgroundColor: Brand.line },
  akisCizgiUst: { top: 0, height: '50%' },
  akisCizgiAlt: { bottom: 0, height: '50%' },
  akisCerceve: { padding: Bosluk.b2, borderRadius: Kose.k16, borderWidth: 2, backgroundColor: Brand.black },
  akisBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text },
  akisAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.textMuted, marginTop: Bosluk.b2 },
});
