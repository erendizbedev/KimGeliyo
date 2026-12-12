import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Marka, MarkaFont } from '@/constants/marka';
import { Yazi } from '@/constants/yazi';

type Tur = 'birincil' | 'cerceve' | 'koyu';

type Props = {
  etiket: string;
  tur?: Tur;
  ikon?: ReactNode;
  sagIkon?: ReactNode;
  onPress?: () => void;
  devreDisi?: boolean;
};

const RENK: Record<Tur, { zemin: string; yazi: string; kenar?: string }> = {
  birincil: { zemin: Marka.sari, yazi: Marka.siyah },
  cerceve: { zemin: 'transparent', yazi: Marka.sari, kenar: Marka.sari },
  koyu: { zemin: Marka.kanat, yazi: Marka.krem },
};

export function MarkaButon({ etiket, tur = 'birincil', ikon, sagIkon, onPress, devreDisi }: Props) {
  const r = RENK[tur];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiket}
      disabled={devreDisi}
      onPress={onPress}
      style={({ pressed }) => [
        stil.buton,
        { backgroundColor: r.zemin, borderColor: r.kenar ?? 'transparent', opacity: devreDisi ? 0.5 : pressed ? 0.82 : 1 },
      ]}>
      <View style={stil.icerik}>
        {ikon}
        <Text style={[stil.etiket, { color: r.yazi }]}>{etiket}</Text>
        {sagIkon}
      </View>
    </Pressable>
  );
}

const stil = StyleSheet.create({
  buton: { height: 56, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center', width: '100%' },
  icerik: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  etiket: { fontFamily: MarkaFont.kalin, fontSize: Yazi.kart, letterSpacing: -0.1 },
});
