import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';

/**
 * Alt menü ikon seti = Tasarım 409 "Cam" (Fambo seçti, 19 Ara 2026; kaynak dal claude/project-thread-qbmcn6
 * tasarim/alt-menu-400/kaynak/ciz3.py). Normal: 1,7 kalınlık ince çizgi. Seçili: sarı dolgu, kapı ve gün
 * noktaları oyulur. Etkinlik ikonları bu dosyada değil, değişmez.
 */
export type Ikon409Ad = 'ev' | 'takvim' | 'arkadaslar' | 'profil' | 'zil';

const BELL = 'M12 3.2a6.1 6.1 0 0 0-6.1 6.1v3.4l-1.7 2.8a1.1 1.1 0 0 0 .95 1.7h13.7a1.1 1.1 0 0 0 .95-1.7L18.1 12.7V9.3A6.1 6.1 0 0 0 12 3.2Z';
const EV = 'M4 10.4L10.7 4.9a2 2 0 0 1 2.6 0L20 10.4V18.5a2.5 2.5 0 0 1-2.5 2.5H6.5A2.5 2.5 0 0 1 4 18.5Z';
const GOVDE = 'M3 20.2C3 16.6 5.8 14.2 9.2 14.2S15.4 16.6 15.4 20.2Z';
const PROFIL = 'M4.5 20.4C4.5 16.4 7.8 13.8 12 13.8S19.5 16.4 19.5 20.4Z';

function Cizgi({ ad, c }: { ad: Ikon409Ad; c: string }) {
  switch (ad) {
    case 'ev':
      return (
        <>
          <Path d={EV} />
          <Path d="M9.6 21v-4a2.4 2.4 0 0 1 4.8 0v4" />
        </>
      );
    case 'takvim':
      return (
        <>
          <Rect x={3.5} y={5} width={17} height={15.5} rx={3.5} />
          <Path d="M3.5 9.8H20.5M8 3v3.6M16 3v3.6" />
          <Circle cx={15.6} cy={15.6} r={1.2} fill={c} stroke="none" />
        </>
      );
    case 'arkadaslar':
      return (
        <>
          <Circle cx={9.2} cy={8.3} r={3.4} />
          <Path d={GOVDE} />
          <Circle cx={16.6} cy={7.8} r={2.6} />
          <Path d="M17.4 13.5C19.7 13.9 21.2 15.9 21.2 19.2" />
        </>
      );
    case 'profil':
      return (
        <>
          <Circle cx={12} cy={8} r={4} />
          <Path d={PROFIL} />
        </>
      );
    case 'zil':
      return (
        <>
          <Path d={BELL} />
          <Path d="M9.7 19.6a2.4 2.4 0 0 0 4.6 0" />
        </>
      );
  }
}

function Dolu({ ad, c, k }: { ad: Ikon409Ad; c: string; k: string }) {
  switch (ad) {
    case 'ev':
      return (
        <>
          <Path d={EV} fill={c} />
          <Path d="M9.7 22v-5a2.3 2.3 0 0 1 4.6 0v5Z" fill={k} stroke="none" />
        </>
      );
    case 'takvim':
      return (
        <>
          <Rect x={3.5} y={5} width={17} height={15.5} rx={3.5} fill={c} />
          <Path d="M8 3v3.6M16 3v3.6" />
          <Path d="M3.5 9.8H20.5" stroke={k} strokeWidth={1.2} />
          <G fill={k} stroke="none">
            <Circle cx={8} cy={13.6} r={1.05} />
            <Circle cx={12} cy={13.6} r={1.05} />
            <Circle cx={16} cy={13.6} r={1.05} />
            <Circle cx={8} cy={17.2} r={1.05} />
            <Circle cx={12} cy={17.2} r={1.05} />
            <Rect x={14.4} y={15.6} width={3.2} height={3.2} rx={1} />
          </G>
        </>
      );
    case 'arkadaslar':
      return (
        <>
          <G opacity={0.55} stroke="none" fill={c}>
            <Circle cx={16.6} cy={7.8} r={2.9} />
            <Path d="M16.6 13.2C19.5 13.2 21.4 15.6 21.4 19.4a.8.8 0 0 1-.8.8H13V14.2C14 13.6 15.2 13.2 16.6 13.2Z" />
          </G>
          <G stroke={k} strokeWidth={3.4}>
            <Circle cx={9.2} cy={8.3} r={3.4} />
            <Path d={GOVDE} />
          </G>
          <Circle cx={9.2} cy={8.3} r={3.4} fill={c} />
          <Path d={GOVDE} fill={c} />
        </>
      );
    case 'profil':
      return (
        <>
          <Circle cx={12} cy={8} r={4} fill={c} />
          <Path d={PROFIL} fill={c} />
        </>
      );
    case 'zil':
      return (
        <>
          <Path d={BELL} fill={c} />
          <Path d="M9.7 19.6a2.4 2.4 0 0 0 4.6 0" />
          <Path d="M2.8 8.2a9.5 9.5 0 0 1 2.4-4.2M21.2 8.2a9.5 9.5 0 0 0-2.4-4.2" />
        </>
      );
  }
}

/** boyut ölçeksiz (tasarım dp); telefona göre ölçek burada uygulanır. k: oyuk rengi (zemin). */
export function MenuIkon409({ ad, renk, boyut, dolu, oyuk }: { ad: Ikon409Ad; renk: string; boyut: number; dolu?: boolean; oyuk: string }) {
  const b = boyut * ETKIN_OLCEK;
  return (
    <Svg width={b} height={b} viewBox="0 0 24 24" fill="none" stroke={renk} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      {dolu ? <Dolu ad={ad} c={renk} k={oyuk} /> : <Cizgi ad={ad} c={renk} />}
    </Svg>
  );
}
