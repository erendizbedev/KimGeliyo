import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient } from 'react-native-svg';

import { pastelDuraklar, useSvgId } from '@/components/sevdigim/arka-plan';
import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { Brand, BrandFonts, PASTEL_TON, TOUCH_MIN, type PastelTon } from '@/constants/brand';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { dokunus } from '@/lib/dokunus';

/**
 * Durum hapı. `tur`:
 * - 'koyu' (varsayılan): koyu tonlu zemin, pastel yazı
 * - 'dolu': pastel zemin, koyu yazı (ör. katılımcı "Geliyor")
 * - 'cerceve': pastel kenar, koyu tonlu zemin, pastel yazı (ör. "✓ Geliyorum", "Yaklaşan etkinlik")
 */
export function Hap({
  etiket,
  ton = 'lavanta',
  tur = 'koyu',
  ikon,
  nokta,
  testID,
  style,
}: {
  etiket: string;
  ton?: PastelTon;
  tur?: 'koyu' | 'dolu' | 'cerceve';
  ikon?: IconName;
  /** Yazının solunda küçük dolu nokta. */
  nokta?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const t = PASTEL_TON[ton];
  const dolu = tur === 'dolu';
  const yazi = dolu ? Brand.koyuYazi : t.renk;
  return (
    <View
      testID={testID}
      style={[styles.hap, { backgroundColor: dolu ? t.renk : t.zemin }, tur === 'cerceve' && { borderWidth: 1, borderColor: t.renk }, style]}>
      {nokta ? <View style={[styles.nokta, { backgroundColor: yazi }]} /> : null}
      {ikon ? <Icon name={ikon} size={16 * ETKIN_OLCEK} color={yazi} strokeWidth={2.6} /> : null}
      <Text style={[styles.hapYazi, { color: yazi }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} maxFontSizeMultiplier={1.2}>
        {etiket}
      </Text>
    </View>
  );
}

export type SegmentSecenek = { anahtar: string; etiket: string; /** Pembe okunmamış noktası */ nokta?: boolean; /** Pembe sayı rozeti */ sayi?: number; testID?: string };

/** Bölümlü seçici (Etkinlikler 46, Arkadaşlar 50): koyu hap zemin, seçili parça düz lavanta + koyu yazı (gradyansız). */
export function SegmentHap({ secenekler, secili, onSec }: { secenekler: SegmentSecenek[]; secili: string; onSec: (anahtar: string) => void }) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {secenekler.map((s) => {
        const acik = s.anahtar === secili;
        return (
          <Pressable
            key={s.anahtar}
            testID={s.testID}
            onPress={() => {
              dokunus('hafif');
              onSec(s.anahtar);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: acik }}
            accessibilityLabel={s.sayi ? `${s.etiket}, ${s.sayi}` : s.etiket}
            style={({ pressed }) => [styles.parca, acik && styles.parcaSecili, pressed && !acik && styles.parcaBasili]}>
            <Text style={[styles.parcaYazi, { color: acik ? Brand.koyuYazi : Brand.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.2}>
              {s.etiket}
            </Text>
            {s.sayi ? (
              <View style={styles.sayi}>
                <Text style={styles.sayiYazi}>{s.sayi > 99 ? '99+' : s.sayi}</Text>
              </View>
            ) : s.nokta ? (
              <View style={styles.segmentNokta} />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Tek ok simgesi: satır sonu, "daha fazla" ve açılır başlıklarda her ekranda aynı boy (20), kalınlık ve soluk renk.
 * Üst çubuktaki geri düğmesi AppHeader'dadır; yazı içinde "›" kullanılmaz.
 */
export function OkIsareti({ yon = 'sag', renk = Brand.textMuted }: { yon?: 'sag' | 'sol' | 'asagi' | 'yukari'; renk?: string }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icon name={OK_ADI[yon]} size={Ikon.orta * ETKIN_OLCEK} color={renk} strokeWidth={2.4} />
    </View>
  );
}

const OK_ADI = { sag: 'chevron-right', sol: 'chevron-left', asagi: 'chevron-down', yukari: 'chevron-up' } as const;

/** Liste satırının solundaki ikon kutusu: koyu tonlu yuvarlak kare içinde pastel çizgi ikon. */
export function IkonKutu({ ikon, ton = 'lavanta', boyut = 48 }: { ikon: IconName; ton?: PastelTon; boyut?: number }) {
  const t = PASTEL_TON[ton];
  const b = boyut * ETKIN_OLCEK;
  return (
    <View style={{ width: b, height: b, borderRadius: b * 0.3, backgroundColor: t.zemin, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={ikon} size={b * 0.5} color={t.renk} strokeWidth={2} />
    </View>
  );
}

const AVATAR_TONLARI: PastelTon[] = ['nane', 'lavanta', 'pembe', 'mavi', 'seftali'];

/** Ada göre hep aynı pastel ton. */
export function avatarTonu(ad: string): PastelTon {
  let h = 0;
  for (const c of ad) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_TONLARI[h % AVATAR_TONLARI.length];
}

/**
 * Baş harf avatarı: pastel dolu daire, koyu harf.
 * `halka`: koyu iç, pastel gradyan halka (Profil 52, üst çubuk "D").
 */
export function HarfAvatar({ ad, boyut = 44, ton, halka }: { ad: string; boyut?: number; ton?: PastelTon; halka?: boolean }) {
  const id = useSvgId('avatar');
  const b = boyut * ETKIN_OLCEK;
  const harf = (ad.trim()[0] ?? '?').toLocaleUpperCase('tr-TR');
  const t = PASTEL_TON[ton ?? avatarTonu(ad)];
  const yazi = { fontFamily: BrandFonts.bold, fontSize: b * 0.42, lineHeight: b * 0.52 };
  if (halka) {
    const k = Math.max(2, b * 0.045);
    return (
      <View style={{ width: b, height: b, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={ad}>
        <Svg width={b} height={b} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              {pastelDuraklar()}
            </LinearGradient>
          </Defs>
          <Circle cx={b / 2} cy={b / 2} r={b / 2 - k / 2} stroke={`url(#${id})`} strokeWidth={k} fill={Brand.surface} />
        </Svg>
        <Text style={[yazi, { color: Brand.lavanta }]} allowFontScaling={false}>
          {harf}
        </Text>
      </View>
    );
  }
  return (
    <View style={{ width: b, height: b, borderRadius: b / 2, backgroundColor: t.renk, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={ad}>
      <Text style={[yazi, { color: Brand.koyuYazi }]} allowFontScaling={false}>
        {harf}
      </Text>
    </View>
  );
}

/** Üst üste binen küçük avatar dizisi (+N ile). */
export function AvatarDizisi({ adlar, en = 5, boyut = 32 }: { adlar: string[]; en?: number; boyut?: number }) {
  const gorunen = adlar.slice(0, en);
  const kalan = adlar.length - gorunen.length;
  const b = boyut * ETKIN_OLCEK;
  return (
    <View style={styles.dizi}>
      {gorunen.map((a, i) => (
        <View key={`${a}-${i}`} style={[styles.diziHalka, { marginLeft: i ? -b * 0.28 : 0, borderRadius: b }]}>
          <HarfAvatar ad={a} boyut={boyut} />
        </View>
      ))}
      {kalan > 0 ? (
        <View style={[styles.diziHalka, { marginLeft: -b * 0.28, borderRadius: b }]}>
          <View style={{ width: b, height: b, borderRadius: b / 2, backgroundColor: Brand.lavanta, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: BrandFonts.bold, fontSize: b * 0.36, color: Brand.koyuYazi }} allowFontScaling={false}>
              +{kalan}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/* ---------- 3D etkinlik ikonları ---------- */

const IKON_3D = {
  kahvalti: require('@/assets/images/etkinlik-3d/kahvalti.png'),
  dogumGunu: require('@/assets/images/etkinlik-3d/dogum-gunu.png'),
  spor: require('@/assets/images/etkinlik-3d/spor-hali-saha.png'),
  sinema: require('@/assets/images/etkinlik-3d/sinema.png'),
  konser: require('@/assets/images/etkinlik-3d/konser.png'),
  yemek: require('@/assets/images/etkinlik-3d/yemek.png'),
  kahve: require('@/assets/images/etkinlik-3d/kahve.png'),
  parti: require('@/assets/images/etkinlik-3d/parti.png'),
  piknik: require('@/assets/images/etkinlik-3d/piknik.png'),
  oyun: require('@/assets/images/etkinlik-3d/oyun-gecesi.png'),
  dugun: require('@/assets/images/etkinlik-3d/dugun.png'),
  seyahat: require('@/assets/images/etkinlik-3d/seyahat.png'),
} as const;

/** Sebep anahtarı (src/lib/event-reasons.ts) → 3D pastel ikon (SPEC eşlemesi). */
export const SEBEP_3D: Record<string, keyof typeof IKON_3D> = {
  kahvalti: 'kahvalti',
  'dogum-gunu': 'dogumGunu',
  'hali-saha': 'spor',
  spor: 'spor',
  'mac-izleme': 'spor',
  sinema: 'sinema',
  konser: 'konser',
  'aksam-yemegi': 'yemek',
  iftar: 'yemek',
  mangal: 'yemek',
  kahve: 'kahve',
  parti: 'parti',
  'yastik-partisi': 'parti',
  piknik: 'piknik',
  'oyun-gecesi': 'oyun',
  gaming: 'oyun',
  'okey-partisi': 'oyun',
  monopoly: 'oyun',
  dugun: 'dugun',
  nisan: 'dugun',
  kina: 'dugun',
  tatil: 'seyahat',
  ugurlama: 'seyahat',
};

/** Etkinlik ikonu: eşlemesi olan sebepte 3D pastel PNG, olmayanda mevcut çizgi ikon aynı yuvarlak kare kutuda. */
export function EtkinlikIkonu({ reason, boyut = 56, style }: { reason: string | null | undefined; boyut?: number; style?: StyleProp<ViewStyle> }) {
  const b = boyut * ETKIN_OLCEK;
  const kose = b * 0.28;
  const anahtar = reason ? SEBEP_3D[reason] : undefined;
  return (
    <View style={[styles.ikonCerceve, { width: b, height: b, borderRadius: kose }, style]}>
      {anahtar ? (
        <Image source={IKON_3D[anahtar]} style={{ width: '100%', height: '100%', borderRadius: kose - 2 }} contentFit="cover" accessibilityIgnoresInvertColors />
      ) : (
        <ReasonBadge reason={reason} size={b - 4} style={{ borderRadius: kose - 2 }} />
      )}
    </View>
  );
}

/** Sarmalayıcı: içerik kart içinde iki yana yaslı satır (ikon + metin + sağ öğe). */
export function Satir({ sol, children, sag, onPress, testID }: { sol?: ReactNode; children: ReactNode; sag?: ReactNode; onPress?: () => void; testID?: string }) {
  const ic = (
    <>
      {sol}
      <View style={styles.satirOrta}>{children}</View>
      {sag}
    </>
  );
  return onPress ? (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.satir, pressed && { opacity: 0.8 }]}>
      {ic}
    </Pressable>
  ) : (
    <View testID={testID} style={styles.satir}>
      {ic}
    </View>
  );
}

const styles = StyleSheet.create({
  hap: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, alignSelf: 'flex-start', maxWidth: '100%', minHeight: 30, paddingHorizontal: Bosluk.b12, borderRadius: Kose.tam },
  hapYazi: { flexShrink: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.metin },
  nokta: { width: 8, height: 8, borderRadius: Kose.k4 },
  segment: { flexDirection: 'row', padding: Bosluk.b4, borderRadius: Kose.tam, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, gap: Bosluk.b4 },
  parca: { flex: 1, minHeight: TOUCH_MIN, borderRadius: Kose.tam, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b6, paddingHorizontal: Bosluk.b8, overflow: 'hidden' },
  parcaSecili: { backgroundColor: Brand.lavanta },
  parcaBasili: { backgroundColor: Brand.surfaceRaised },
  parcaYazi: { flexShrink: 1, fontFamily: BrandFonts.bold, fontSize: Yazi.kart },
  segmentNokta: { width: 8, height: 8, borderRadius: Kose.k4, backgroundColor: Brand.pembe, marginTop: -Bosluk.b12 },
  sayi: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: Bosluk.b4, backgroundColor: Brand.pembe, alignItems: 'center', justifyContent: 'center' },
  sayiYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.kucuk, color: Brand.koyuYazi },
  dizi: { flexDirection: 'row', alignItems: 'center' },
  diziHalka: { borderWidth: 2, borderColor: Brand.surface },
  ikonCerceve: { padding: Bosluk.b2, backgroundColor: Brand.surfaceRaised, borderWidth: 1, borderColor: Brand.line, overflow: 'hidden' },
  satir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, minHeight: TOUCH_MIN },
  satirOrta: { flex: 1, minWidth: 0, gap: Bosluk.b2 },
});
