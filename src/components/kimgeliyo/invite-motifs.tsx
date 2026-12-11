import Svg, { Circle, Line, Path, Polygon, Rect } from 'react-native-svg';

/** Davet kartı süsleri: satır içi SVG, 120x40 çizim alanı. Renk kartın vurgu renginden gelir. */
export type MotifName = 'rings' | 'double-rings' | 'henna' | 'party' | 'cap';

export const MOTIF_NAMES: readonly MotifName[] = ['rings', 'double-rings', 'henna', 'party', 'cap'];

const W = 120;
const H = 40;

/** Köşeli çiçek/yaprak dalı (düğün süsü): bir kök ve iki yaprak. */
function Sprig({ x, flip, color }: { x: number; flip?: boolean; color: string }) {
  const s = flip ? -1 : 1;
  return (
    <>
      <Path d={`M${x} 20 q${10 * s} -2 ${18 * s} 0`} stroke={color} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <Path d={`M${x + 8 * s} 20 q${2 * s} -9 ${9 * s} -9 q0 8 ${-9 * s} 9`} fill={color} />
      <Path d={`M${x + 8 * s} 20 q${2 * s} 9 ${9 * s} 9 q0 -8 ${-9 * s} -9`} fill={color} opacity={0.6} />
    </>
  );
}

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
      {name === 'double-rings' ? (
        <>
          <Sprig x={8} color={color} />
          <Sprig x={112} flip color={color} />
          <Circle cx={52} cy={20} r={12} stroke={color} strokeWidth={3} fill="none" />
          <Circle cx={68} cy={20} r={12} stroke={color} strokeWidth={3} fill="none" />
          <Circle cx={60} cy={8} r={2} fill={color} />
        </>
      ) : null}
      {name === 'henna' ? (
        <>
          <Line x1={4} y1={20} x2={116} y2={20} stroke={color} strokeWidth={1} opacity={0.6} />
          {[14, 36, 84, 106].map((x) => (
            <Polygon key={x} points={`${x},12 ${x + 7},20 ${x},28 ${x - 7},20`} fill="none" stroke={color} strokeWidth={1.8} />
          ))}
          {[14, 36, 84, 106].map((x) => (
            <Circle key={`d${x}`} cx={x} cy={20} r={2} fill={color} />
          ))}
          <Polygon points="60,4 70,20 60,36 50,20" fill="none" stroke={color} strokeWidth={2} />
          <Polygon points="60,11 65,20 60,29 55,20" fill={color} />
          {[25, 95].map((x) => (
            <Circle key={`s${x}`} cx={x} cy={20} r={1.4} fill={color} />
          ))}
        </>
      ) : null}
      {name === 'party' ? (
        <>
          <Rect x={42} y={22} width={36} height={12} rx={3} fill={color} />
          <Rect x={47} y={13} width={26} height={9} rx={3} fill={color} opacity={0.75} />
          <Path d="M42 27 q4.5 4 9 0 t9 0 t9 0 t9 0" stroke="#00000044" strokeWidth={1.4} fill="none" />
          {[53, 60, 67].map((x) => (
            <Rect key={x} x={x - 1} y={4} width={2} height={9} rx={1} fill={color} />
          ))}
          {[53, 60, 67].map((x) => (
            <Circle key={`f${x}`} cx={x} cy={3} r={1.6} fill={color} opacity={0.9} />
          ))}
          <Rect x={10} y={8} width={6} height={3} rx={1} fill={color} transform="rotate(-25 13 9)" />
          <Rect x={24} y={24} width={6} height={3} rx={1} fill={color} transform="rotate(30 27 25)" opacity={0.8} />
          <Circle cx={30} cy={10} r={2.4} fill={color} />
          <Circle cx={14} cy={28} r={2} fill={color} opacity={0.8} />
          <Rect x={92} y={10} width={6} height={3} rx={1} fill={color} transform="rotate(25 95 11)" />
          <Rect x={104} y={26} width={6} height={3} rx={1} fill={color} transform="rotate(-30 107 27)" opacity={0.8} />
          <Circle cx={90} cy={28} r={2.4} fill={color} />
          <Circle cx={108} cy={12} r={2} fill={color} opacity={0.8} />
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
