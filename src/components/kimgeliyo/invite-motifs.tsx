import Svg, { Circle, Line, Path, Polygon } from 'react-native-svg';

/** Davet kartı süsleri: satır içi SVG, 120x40 çizim alanı. Renk kartın vurgu renginden gelir. */
export type MotifName = 'rings' | 'cap';

export const MOTIF_NAMES: readonly MotifName[] = ['rings', 'cap'];

const W = 120;
const H = 40;

export function InviteMotif({ name, color, width = 120 }: { name: MotifName; color: string; width?: number }) {
  const height = (width * H) / W;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${W} ${H}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {name === 'rings' ? (
        <>
          <Line x1={8} y1={22} x2={40} y2={22} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
          <Line x1={80} y1={22} x2={112} y2={22} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
          <Circle cx={60} cy={26} r={11} stroke={color} strokeWidth={3.2} fill="none" />
          <Polygon points="60,2 67,8 60,16 53,8" fill={color} />
          <Line x1={60} y1={2} x2={60} y2={16} stroke="#00000033" strokeWidth={1} />
          <Circle cx={44} cy={10} r={1.8} fill={color} />
          <Circle cx={76} cy={10} r={1.8} fill={color} />
        </>
      ) : null}
      {name === 'cap' ? (
        <>
          <Line x1={6} y1={34} x2={44} y2={34} stroke={color} strokeWidth={1.4} opacity={0.6} />
          <Line x1={76} y1={34} x2={114} y2={34} stroke={color} strokeWidth={1.4} opacity={0.6} />
          <Polygon points="60,4 90,16 60,28 30,16" fill={color} />
          <Path d="M45 22 v8 q15 7 30 0 v-8 l-15 7 z" fill={color} opacity={0.7} />
          <Line x1={90} y1={16} x2={90} y2={30} stroke={color} strokeWidth={1.8} strokeLinecap="round" />
          <Circle cx={90} cy={32} r={2.6} fill={color} />
        </>
      ) : null}
    </Svg>
  );
}
