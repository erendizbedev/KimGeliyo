import { useId } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { Brand, BrandFonts } from '@/constants/brand';

/**
 * Rozet ikonu, "Kapı tabelası" stili (tasarim/rozet-v1, Stil B):
 * sarı neon kapı kemeri, altından sızan ışık, üstte rozet numarası (I–IV).
 * Kilitli hali gri, kesik çizgili ve kilitli.
 */
const NUMS: Record<string, string> = {
  'sozune-sadik': 'I',
  'kesin-gelir': 'II',
  'gercek-dost': 'III',
  'ortamin-aranani': 'IV',
};

const LOCKED = { stroke: '#3E3E3E', icon: '#5A5A5A', keyBg: '#2A2A2A', keyText: '#7A7A7A', lock: '#8A8A8A' };

const ARCH = 'M40 236 L40 112 A80 80 0 0 1 200 112 L200 236 Z';
const INNER = 'M58 236 L58 116 A62 62 0 0 1 182 116 L182 236';

// İnce belli çay bardağı (alt orta noktası 0,0)
const GLASS =
  'M-12 -54 C-11 -42 -5 -38 -5 -30 C-5 -24 -10 -19 -10 -10 C-10 -4 -8 0 -6 0 L6 0 C8 0 10 -4 10 -10 C10 -19 5 -24 5 -30 C5 -38 11 -42 12 -54 Z';
const TEA = 'M-6 -25 C-8 -21 -10 -17 -10 -10 C-10 -4 -8 0 -6 0 L6 0 C8 0 10 -4 10 -10 C10 -17 8 -21 6 -25 Z';

/** Rozetin çizgi ikonu, 100x100 kutuda. */
function Glyph({ badgeKey, color, sw }: { badgeKey: string; color: string; sw: number }) {
  const line = { fill: 'none', stroke: color, strokeWidth: sw, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  switch (badgeKey) {
    case 'sozune-sadik': // anahtar + onay
      return (
        <G {...line}>
          <Circle cx={34} cy={36} r={19} />
          <Path d="M47.5 49.5 L82 84" />
          <Path d="M66 68 L75 59" />
          <Path d="M75.5 77.5 L84 69" />
          <Path d="M25.5 36.5 L31.5 42.5 L43 30.5" />
        </G>
      );
    case 'kesin-gelir': // aralık kapı + giren kişi
      return (
        <G>
          <Polygon points="66,86 92,95 22,95 40,86" fill={color} opacity={0.28} />
          <G {...line}>
            <Path d="M22 86 L22 14 L66 14 L66 86" />
            <Path d="M10 86 L90 86" />
          </G>
          <Polygon points="22,14 38,22 38,80 22,86" fill={color} />
          <Circle cx={53} cy={33} r={6.5} fill={color} />
          <G {...line}>
            <Path d="M53 43 L53 61" />
            <Path d="M53 61 L46 79" />
            <Path d="M53 61 L60 79" />
            <Path d="M53 48 L45 57" />
            <Path d="M53 48 L61 56" />
          </G>
        </G>
      );
    case 'gercek-dost': // tokuşan iki çay bardağı
      return (
        <G>
          {(
            [
              [31, 10],
              [69, -10],
            ] as const
          ).map(([x, rot]) => (
            <G key={x} transform={`translate(${x} 84) rotate(${rot})`}>
              <Path d={TEA} fill={color} opacity={0.75} />
              <Path d={GLASS} {...line} />
            </G>
          ))}
          <G {...line}>
            <Path d="M14 91 L44 91" />
            <Path d="M56 91 L86 91" />
            <Path d="M50 22 L50 12" />
            <Path d="M41 25 L35 18" />
            <Path d="M59 25 L65 18" />
          </G>
        </G>
      );
    default: // ortamin-aranani: taçlı, çalan zil
      return (
        <G>
          <Path d="M38 25 L35 9 L44 16 L50 6 L56 16 L65 9 L62 25 Z" fill={color} />
          <G {...line}>
            <Path d="M50 31 C37 31 33 43 33 55 L33 64 L27 72 L73 72 L67 64 L67 55 C67 43 63 31 50 31 Z" />
            <Path d="M21 45 Q15 55 21 65" />
            <Path d="M12 39 Q3 55 12 71" />
            <Path d="M79 45 Q85 55 79 65" />
            <Path d="M88 39 Q97 55 88 71" />
          </G>
          <Circle cx={50} cy={80} r={5.5} fill={color} />
        </G>
      );
  }
}

type Props = {
  badgeKey: string;
  earned: boolean;
  /** Genişlik (dp); yükseklik orana göre hesaplanır. */
  size: number;
};

/** Görünüm kutusu: genişlik/yükseklik oranı 256/280. */
export const BADGE_ICON_RATIO = 280 / 256;

export function BadgeIcon({ badgeKey, earned, size }: Props) {
  const id = useId().replace(/:/g, '');
  const stroke = earned ? Brand.yellow : LOCKED.stroke;
  const icon = earned ? Brand.yellow : LOCKED.icon;
  const dash = earned ? undefined : '10 8';
  return (
    <Svg width={size} height={size * BADGE_ICON_RATIO} viewBox="-8 6 256 280" accessible={false}>
      <Defs>
        <LinearGradient id={`lt${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={Brand.yellow} stopOpacity={0.45} />
          <Stop offset="1" stopColor={Brand.yellow} stopOpacity={0} />
        </LinearGradient>
        <RadialGradient id={`in${id}`} cx="50%" cy="85%" r="75%">
          <Stop offset="0" stopColor={Brand.yellow} stopOpacity={0.22} />
          <Stop offset="1" stopColor={Brand.yellow} stopOpacity={0} />
        </RadialGradient>
      </Defs>

      {earned ? (
        <G>
          <Polygon points="40,236 200,236 236,280 4,280" fill={`url(#lt${id})`} />
          <Path d={ARCH} fill={`url(#in${id})`} />
          {/* neon parıltısı: kalın, saydam alt çizgi */}
          <Path d={ARCH} fill="none" stroke={Brand.yellow} strokeWidth={18} strokeOpacity={0.16} strokeLinejoin="round" />
        </G>
      ) : (
        <Path d={ARCH} fill="#141414" />
      )}

      <Path d={ARCH} fill="none" stroke={stroke} strokeWidth={6} strokeLinejoin="round" strokeDasharray={dash} />
      <Path d={INNER} fill="none" stroke={stroke} strokeWidth={2} opacity={0.5} />
      <G transform="translate(63 112) scale(1.14)">
        <Glyph badgeKey={badgeKey} color={icon} sw={5.6} />
      </G>

      {/* kilit taşı: rozet numarası */}
      <Path
        d="M96 14 L144 14 L138 50 L102 50 Z"
        fill={earned ? Brand.yellow : LOCKED.keyBg}
        stroke={Brand.black}
        strokeWidth={3}
      />
      <SvgText x={120} y={42} textAnchor="middle" fontFamily={BrandFonts.heading} fontSize={24} fill={earned ? Brand.black : LOCKED.keyText}>
        {NUMS[badgeKey] ?? ''}
      </SvgText>

      {earned ? null : (
        <G transform="translate(91 207) scale(1.45)">
          <Circle cx={20} cy={20} r={19} fill={Brand.black} stroke={LOCKED.lock} strokeWidth={2.5} />
          <Path d="M14 18 L14 14.5 A6 6 0 0 1 26 14.5 L26 18" fill="none" stroke={LOCKED.lock} strokeWidth={3} strokeLinecap="round" />
          <Rect x={11} y={18} width={18} height={13} rx={3} fill={LOCKED.lock} />
          <Circle cx={20} cy={24.5} r={2} fill={Brand.black} />
        </G>
      )}
    </Svg>
  );
}
