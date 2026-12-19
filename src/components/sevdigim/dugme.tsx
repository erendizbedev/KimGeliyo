import { isValidElement, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect } from 'react-native-svg';

import { pastelDuraklar, useSvgId } from '@/components/sevdigim/arka-plan';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';

type IkonGirdi = IconName | ReactNode;

function ikonCiz(ikon: IkonGirdi | undefined, renk: string, boyut = 20) {
  if (ikon == null || ikon === false) return null;
  if (typeof ikon === 'string') return <Icon name={ikon as IconName} size={boyut * ETKIN_OLCEK} color={renk} strokeWidth={2.4} />;
  return isValidElement(ikon) ? ikon : null;
}

/** SVG ile tam kaplayan pastel gradyan dolgu (hap köşeli). */
function GradyanDolgu({ yaricap, saydamlik = 1 }: { yaricap: number; saydamlik?: number }) {
  const id = useSvgId('dolgu');
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          {pastelDuraklar(saydamlik)}
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" rx={yaricap} ry={yaricap} fill={`url(#${id})`} />
    </Svg>
  );
}

type DugmeOzellik = {
  etiket: string;
  onPress?: () => void;
  ikon?: IkonGirdi;
  kapali?: boolean;
  yukleniyor?: boolean;
  testID?: string;
  /** Tasarımdaki yükseklik (ölçeklenmeden önce); varsayılan 56. */
  yukseklik?: number;
  style?: StyleProp<ViewStyle>;
};

/** Ana düğme: hap biçimi, pastel gradyan dolgu, koyu yazı, 56 yükseklik, isteğe bağlı ikon. */
export function GradyanDugme({ etiket, onPress, ikon, kapali, yukleniyor, testID, yukseklik = 56, style }: DugmeOzellik) {
  const h = Math.max(TOUCH_MIN, yukseklik * ETKIN_OLCEK);
  const pasif = kapali || yukleniyor;
  return (
    <Pressable
      testID={testID}
      onPress={pasif ? undefined : onPress}
      disabled={pasif}
      accessibilityRole="button"
      accessibilityLabel={etiket}
      accessibilityState={{ disabled: !!kapali, busy: !!yukleniyor }}
      style={({ pressed }) => [styles.dugme, { height: h, borderRadius: h / 2 }, !kapali && styles.dugmeParilti, pressed && styles.basili, style]}>
      {kapali ? <View style={[StyleSheet.absoluteFill, styles.kapaliZemin, { borderRadius: h / 2 }]} /> : <GradyanDolgu yaricap={h / 2} />}
      {yukleniyor ? <ActivityIndicator color={Brand.koyuYazi} /> : ikonCiz(ikon, kapali ? Brand.disabledText : Brand.koyuYazi)}
      <Text style={[styles.yazi, { color: kapali ? Brand.disabledText : Brand.koyuYazi }, yukleniyor && styles.soluk]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {etiket}
      </Text>
    </Pressable>
  );
}

/** Çizgi (çerçeveli) hap düğme. `gradyanKenar`: pastel gradyan kenar; `renk`: yazı ve ikon rengi. */
export function CizgiDugme({
  etiket,
  onPress,
  ikon,
  kapali,
  yukleniyor,
  testID,
  yukseklik = 56,
  style,
  renk = Brand.text,
  ikonRengi,
  gradyanKenar,
}: DugmeOzellik & { renk?: string; ikonRengi?: string; gradyanKenar?: boolean }) {
  const h = Math.max(TOUCH_MIN, yukseklik * ETKIN_OLCEK);
  const pasif = kapali || yukleniyor;
  const yaziRengi = kapali ? Brand.disabledText : renk;
  return (
    <Pressable
      testID={testID}
      onPress={pasif ? undefined : onPress}
      disabled={pasif}
      accessibilityRole="button"
      accessibilityLabel={etiket}
      accessibilityState={{ disabled: !!kapali, busy: !!yukleniyor }}
      style={({ pressed }) => [
        styles.dugme,
        { height: h, borderRadius: h / 2 },
        gradyanKenar ? styles.gradyanKenarDis : styles.cizgi,
        pressed && styles.basili,
        style,
      ]}>
      {gradyanKenar ? (
        <>
          <GradyanDolgu yaricap={h / 2} />
          <View style={[StyleSheet.absoluteFill, styles.gradyanKenarIc, { borderRadius: h / 2 - 1.5 }]} />
        </>
      ) : null}
      {yukleniyor ? <ActivityIndicator color={yaziRengi} /> : ikonCiz(ikon, ikonRengi ?? yaziRengi)}
      <Text style={[styles.yazi, { color: yaziRengi }, yukleniyor && styles.soluk]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {etiket}
      </Text>
    </Pressable>
  );
}

/** Üst çubuk için yuvarlak koyu ikon düğmesi (48). `nokta` > 0 ya da true ise sağ üstte pembe nokta. */
export function YuvarlakIkonDugme({
  ikon,
  etiket,
  onPress,
  testID,
  nokta,
  renk = Brand.text,
}: {
  ikon: IkonGirdi;
  etiket: string;
  onPress?: () => void;
  testID?: string;
  nokta?: number | boolean;
  renk?: string;
}) {
  const var_ = typeof nokta === 'number' ? nokta > 0 : !!nokta;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={etiket}
      style={({ pressed }) => [styles.yuvarlak, pressed && styles.yuvarlakBasili]}>
      {ikonCiz(ikon, renk, 22)}
      {var_ ? <View style={styles.nokta} testID={testID ? `${testID}-rozet` : undefined} /> : null}
    </Pressable>
  );
}

/** Pastel gradyanlı aç/kapa düğmesi. */
export function GradyanToggle({
  deger,
  onDegis,
  etiket,
  testID,
  kapali,
}: {
  deger: boolean;
  onDegis: (yeni: boolean) => void;
  etiket: string;
  testID?: string;
  kapali?: boolean;
}) {
  const h = 30 * ETKIN_OLCEK;
  return (
    <Pressable
      testID={testID}
      onPress={kapali ? undefined : () => onDegis(!deger)}
      disabled={kapali}
      hitSlop={10}
      accessibilityRole="switch"
      accessibilityLabel={etiket}
      accessibilityState={{ checked: deger, disabled: !!kapali }}
      style={[styles.toggle, { borderRadius: h / 2, justifyContent: deger ? 'flex-end' : 'flex-start' }, kapali && styles.soluk]}>
      {deger ? <GradyanDolgu yaricap={h / 2} /> : null}
      <View style={styles.topuz} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dugme: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b8, paddingHorizontal: Bosluk.b20, overflow: 'hidden' },
  dugmeParilti: { boxShadow: `0px 0px 18px 0px ${Brand.parilti}` },
  kapaliZemin: { backgroundColor: Brand.surfaceRaised },
  basili: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  yazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, letterSpacing: -0.2 },
  soluk: { opacity: 0.5 },
  cizgi: { borderWidth: 1.5, borderColor: Brand.line, backgroundColor: Brand.surface },
  gradyanKenarDis: { backgroundColor: 'transparent' },
  gradyanKenarIc: { margin: 1.5, backgroundColor: Brand.black },
  yuvarlak: {
    width: TOUCH_MIN,
    height: TOUCH_MIN,
    borderRadius: Kose.tam,
    backgroundColor: Brand.ikonDugme,
    borderWidth: 1,
    borderColor: Brand.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yuvarlakBasili: { backgroundColor: Brand.surfaceRaised },
  nokta: { position: 'absolute', top: 9, right: 10, width: 9, height: 9, borderRadius: 5, backgroundColor: Brand.pembe, borderWidth: 1.5, borderColor: Brand.ikonDugme },
  toggle: { width: 52, height: 30, padding: 3, flexDirection: 'row', alignItems: 'center', backgroundColor: Brand.line, overflow: 'hidden' },
  topuz: { width: 24, height: 24, borderRadius: Kose.k12, backgroundColor: Brand.beyaz },
});
