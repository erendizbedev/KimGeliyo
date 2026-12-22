import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Icon } from '@/components/kimgeliyo/icon';
import { OkIsareti } from '@/components/sevdigim/hap';
import type { IconName } from '@/components/kimgeliyo/icon-data';

import { Brand, PASTEL_TON, type PastelTon } from '@/constants/brand';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';

/** Menü (53), Ayarlar (55) ve Sosyal Puan (54) için çizgi ikonlar (lucide çizimi). */
export type SevdigimIkonAdi =
  | 'bilgi'
  | 'yildiz'
  | 'tac'
  | 'soru'
  | 'zarf'
  | 'ayar'
  | 'belge'
  | 'cikis'
  | 'arkadaslar'
  | 'kisi'
  | 'kilit'
  | 'anahtar'
  | 'ses'
  | 'tik'
  | 'arti'
  | 'saat'
  | 'carpi'
  | 'ok';

function Cizim({ ad }: { ad: SevdigimIkonAdi }) {
  switch (ad) {
    case 'bilgi':
      return (
        <>
          <Circle cx={12} cy={12} r={10} />
          <Path d="M12 16v-4M12 8h.01" />
        </>
      );
    case 'yildiz':
      return <Path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />;
    case 'tac':
      return <Path d="M2 18h20M3 7l4.5 4.5L12 5l4.5 6.5L21 7l-1.5 11h-15L3 7z" />;
    case 'soru':
      return (
        <>
          <Path d="M21 15a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z" />
          <Path d="M10.2 8.2a2.3 2.3 0 0 1 4.4 1c0 1.5-2.3 2-2.3 2M12.3 14h.01" />
        </>
      );
    case 'zarf':
      return (
        <>
          <Rect x={2} y={4} width={20} height={16} rx={2} />
          <Path d="M22 7l-10 6L2 7" />
        </>
      );
    case 'ayar':
      return (
        <>
          <Circle cx={12} cy={12} r={3} />
          <Path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12" />
          <Circle cx={12} cy={12} r={7} />
        </>
      );
    case 'belge':
      return (
        <>
          <Rect x={5} y={2} width={14} height={20} rx={2} />
          <Path d="M9 7h6M9 11h6M9 15h6M9 19h3" />
        </>
      );
    case 'cikis':
      return <Path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5M15 7l5 5-5 5M20 12H9" />;
    case 'arkadaslar':
      return (
        <>
          <Circle cx={9} cy={8} r={4} />
          <Path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 3.13a4 4 0 0 1 0 7.75M22 21v-1a6 6 0 0 0-4-5.66" />
        </>
      );
    case 'kisi':
      return (
        <>
          <Circle cx={12} cy={8} r={4} />
          <Path d="M4 21v-1a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v1" />
        </>
      );
    case 'kilit':
      return (
        <>
          <Rect x={4} y={11} width={16} height={10} rx={2} />
          <Path d="M8 11V7a4 4 0 0 1 8 0v4" />
          <Circle cx={12} cy={16} r={1} />
        </>
      );
    case 'anahtar':
      return (
        <>
          <Circle cx={7.5} cy={15.5} r={4.5} />
          <Path d="M10.7 12.3L21 2M17 6l3 3M14 9l2 2" />
        </>
      );
    case 'ses':
      return <Path d="M11 5L6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" />;
    case 'tik':
      return <Path d="M20 6L9 17l-5-5" />;
    case 'arti':
      return <Path d="M12 5v14M5 12h14" />;
    case 'saat':
      return (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M12 7v5l3 2" />
        </>
      );
    case 'carpi':
      return <Path d="M18 6L6 18M6 6l12 12" />;
    case 'ok':
      return <Path d="M9 18l6-6-6-6" />;
  }
}

export function SevdigimIkon({ ad, renk = Brand.text, boyut = 22, kalinlik = 2 }: { ad: SevdigimIkonAdi; renk?: string; boyut?: number; kalinlik?: number }) {
  return (
    <Svg width={boyut} height={boyut} viewBox="0 0 24 24" fill="none" stroke={renk} strokeWidth={kalinlik} strokeLinecap="round" strokeLinejoin="round">
      <Cizim ad={ad} />
    </Svg>
  );
}

/** Satır solundaki ikon kutusu: koyu tonlu yuvarlak kare + pastel çizgi ikon. `sari`: Sosyal Puan yıldızı (görsel 53). */
export function TonluIkonKutu({ ad, ton = 'lavanta', boyut = 48, sari }: { ad: SevdigimIkonAdi; ton?: PastelTon; boyut?: number; sari?: boolean }) {
  const t = PASTEL_TON[ton];
  const b = boyut * ETKIN_OLCEK;
  return (
    <View style={{ width: b, height: b, borderRadius: b * 0.3, backgroundColor: sari ? SARI_ZEMIN : t.zemin, alignItems: 'center', justifyContent: 'center' }}>
      <SevdigimIkon ad={ad} renk={sari ? Brand.logoSari : t.renk} boyut={b * 0.5} />
    </View>
  );
}

/** Logo sarısının koyu tonu (yıldız ikon kutusu). */
const SARI_ZEMIN = Brand.premiumSurface;

/** Satır sonundaki ok (ortak OkIsareti). */
export function SagOk() {
  return <OkIsareti />;
}

/**
 * Gradyanlı düğme ikonu: View içinde çizilir; web'de mutlak konumlu gradyan katmanının altında kalmasın
 * (RN-web View'ları konumludur, çıplak <svg> değildir).
 */
export function DugmeIkonu({ ad, renk = Brand.koyuYazi, boyut = 20 }: { ad: IconName; renk?: string; boyut?: number }) {
  return (
    <View>
      <Icon name={ad} size={boyut * ETKIN_OLCEK} color={renk} strokeWidth={2.4} />
    </View>
  );
}
