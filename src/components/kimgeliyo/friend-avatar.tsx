import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { AvatarLook } from '@/lib/demo-friends';

/** Demo arkadaşın profil resmi: uygulama içinde çizilen yüz (dosya yok, telif yok). */
export function FriendAvatar({ look, size = 44 }: { look: AvatarLook; size?: number }) {
  const { bg, skin, hair, hairStyle, shirt } = look;
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Circle cx={32} cy={32} r={32} fill={bg} />
      <G>
        {/* uzun saçın arka kısmı */}
        {hairStyle === 'long' && <Path d="M15 30 Q14 52 20 58 L44 58 Q50 52 49 30 Z" fill={hair} />}
        {hairStyle === 'curly' && (
          <G fill={hair}>
            <Circle cx={18} cy={30} r={7} />
            <Circle cx={46} cy={30} r={7} />
            <Circle cx={19} cy={40} r={6} />
            <Circle cx={45} cy={40} r={6} />
          </G>
        )}
        {/* omuzlar ve boyun */}
        <Path d="M10 64 Q12 48 32 47 Q52 48 54 64 Z" fill={shirt} />
        <Rect x={27} y={38} width={10} height={11} rx={4} fill={skin} />
        {/* yüz */}
        <Ellipse cx={32} cy={30} rx={13} ry={15} fill={skin} />
        <Circle cx={19} cy={31} r={2.6} fill={skin} />
        <Circle cx={45} cy={31} r={2.6} fill={skin} />
        {/* saç üst kısmı */}
        {hairStyle === 'short' && <Path d="M19 27 Q18 13 32 13 Q46 13 45 27 Q42 20 32 20 Q22 20 19 27 Z" fill={hair} />}
        {hairStyle === 'side' && <Path d="M19 28 Q17 12 33 13 Q47 14 45 28 Q43 19 36 18 Q30 23 19 28 Z" fill={hair} />}
        {hairStyle === 'long' && <Path d="M18 32 Q16 12 32 12 Q48 12 46 32 Q44 20 32 19 Q24 20 18 32 Z" fill={hair} />}
        {hairStyle === 'bun' && (
          <G fill={hair}>
            <Circle cx={32} cy={10} r={6} />
            <Path d="M19 28 Q18 14 32 14 Q46 14 45 28 Q42 20 32 20 Q22 20 19 28 Z" />
          </G>
        )}
        {hairStyle === 'curly' && (
          <G fill={hair}>
            <Circle cx={22} cy={19} r={6} />
            <Circle cx={32} cy={15} r={7} />
            <Circle cx={42} cy={19} r={6} />
            <Circle cx={18} cy={25} r={4.5} />
            <Circle cx={46} cy={25} r={4.5} />
          </G>
        )}
        {hairStyle === 'cap' && (
          <G fill={hair}>
            <Path d="M18 25 Q18 12 32 12 Q46 12 46 25 Z" />
            <Path d="M30 23 L52 23 Q52 27 46 27 L30 27 Z" />
          </G>
        )}
        {hairStyle === 'bald' && <Path d="M19 27 Q19 22 21 20 Q20 26 21 30 Z M45 27 Q45 22 43 20 Q44 26 43 30 Z" fill={hair} />}
        {/* yüz detayları */}
        {look.beard && <Path d="M19 31 Q20 46 32 46 Q44 46 45 31 Q42 40 32 40 Q22 40 19 31 Z" fill={hair} />}
        {look.mustache && <Path d="M26 36 Q32 33 38 36 Q32 35.5 26 36 Z" fill={hair} stroke={hair} strokeWidth={1.5} />}
        <Circle cx={27} cy={30} r={1.7} fill="#1A1A1A" />
        <Circle cx={37} cy={30} r={1.7} fill="#1A1A1A" />
        <Path d="M27.5 37.5 Q32 41 36.5 37.5" stroke="#5B2E22" strokeWidth={1.6} fill="none" strokeLinecap="round" />
        {look.glasses && (
          <G stroke="#1A1A1A" strokeWidth={1.4} fill="none">
            <Circle cx={27} cy={30} r={4} />
            <Circle cx={37} cy={30} r={4} />
            <Path d="M31 30 L33 30" />
          </G>
        )}
      </G>
    </Svg>
  );
}
