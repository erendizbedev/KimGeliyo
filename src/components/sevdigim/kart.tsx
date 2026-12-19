import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect } from 'react-native-svg';

import { pastelDuraklar, useSvgId } from '@/components/sevdigim/arka-plan';
import { Brand } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';

type KartOzellik = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Verilirse kart basılabilir olur. */
  onPress?: () => void;
  testID?: string;
  etiket?: string;
  /** İç boşluk; varsayılan 18. */
  dolgu?: number;
};

/** Düz kart: #131317 yüzey, köşe 24, 1px #26262C kenar. */
export function Kart({ children, style, onPress, testID, etiket, dolgu = Bosluk.b18 }: KartOzellik) {
  const ic = [styles.kart, { padding: dolgu * ETKIN_OLCEK }, style];
  if (!onPress)
    return (
      <View testID={testID} style={ic}>
        {children}
      </View>
    );
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiket}
      style={({ pressed }) => [ic, pressed && styles.basili]}>
      {children}
    </Pressable>
  );
}

const KENAR = 1.5;

/** Öne çıkan kart: 1.5px pastel gradyan kenar + hafif renkli parıltı. */
export function GradyanKenarKart({ children, style, onPress, testID, etiket, dolgu = Bosluk.b18, parilti = true }: KartOzellik & { parilti?: boolean }) {
  const id = useSvgId('kenar');
  const kose = Kose.k24 * ETKIN_OLCEK;
  const govde = (pressed: boolean) => (
    <>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            {pastelDuraklar()}
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" rx={kose} ry={kose} fill={`url(#${id})`} />
      </Svg>
      <View style={[styles.ic, { borderRadius: kose - KENAR, padding: dolgu * ETKIN_OLCEK }, pressed && styles.icBasili]}>{children}</View>
    </>
  );
  const dis = [styles.gradyanDis, { borderRadius: kose }, parilti && styles.parilti, style];
  if (!onPress)
    return (
      <View testID={testID} style={dis}>
        {govde(false)}
      </View>
    );
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={etiket} style={dis}>
      {({ pressed }) => govde(pressed)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kart: { backgroundColor: Brand.surface, borderRadius: Kose.k24, borderWidth: 1, borderColor: Brand.line },
  basili: { backgroundColor: Brand.surfaceRaised },
  gradyanDis: { padding: KENAR },
  parilti: { boxShadow: `0px 0px 22px 0px ${Brand.parilti}` },
  ic: { backgroundColor: Brand.surface },
  icBasili: { backgroundColor: Brand.surfaceRaised },
});
