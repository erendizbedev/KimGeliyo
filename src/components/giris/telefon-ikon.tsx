import Svg, { Path, Rect } from 'react-native-svg';

type Props = { renk: string; boyut?: number };

export function TelefonIkon({ renk, boyut = 19 }: Props) {
  return (
    <Svg width={boyut} height={boyut} viewBox="0 0 24 24" fill="none" stroke={renk} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={6} y={2} width={12} height={20} rx={3} />
      <Path d="M11 18h2" />
    </Svg>
  );
}

export function GeriIkon({ renk }: { renk: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={renk} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M19 12H5" />
      <Path d="M11 6l-6 6 6 6" />
    </Svg>
  );
}

export function OkIkon({ renk }: { renk: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={renk} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 12h14" />
      <Path d="M13 6l6 6-6 6" />
    </Svg>
  );
}

export function KilitIkon({ renk }: { renk: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={renk} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={3} y={11} width={18} height={10} rx={2} />
      <Path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </Svg>
  );
}
