import type { ReactNode } from 'react';

import { Dugme } from '@/components/ui/dugme';

type Tur = 'birincil' | 'cerceve' | 'koyu';

type Props = {
  etiket: string;
  tur?: Tur;
  ikon?: ReactNode;
  sagIkon?: ReactNode;
  onPress?: () => void;
  devreDisi?: boolean;
};

export function MarkaButon({ etiket, tur = 'birincil', ikon, sagIkon, onPress, devreDisi }: Props) {
  return (
    <Dugme
      etiket={etiket}
      accessibilityLabel={etiket}
      tur={tur === 'birincil' ? 'ana' : 'ikinci'}
      ikon={ikon}
      sagIkon={sagIkon}
      onPress={onPress}
      kapali={devreDisi}
      yukseklik={56}
      style={{ width: '100%' }}
    />
  );
}
