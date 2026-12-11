import { createElement, type ComponentType } from 'react';
import { View, type ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Polyline, Rect } from 'react-native-svg';

import { ICONS, type IconEl, type IconName } from '@/components/kimgeliyo/icon-data';
import { Brand } from '@/constants/brand';
import { findReason } from '@/lib/event-reasons';

const TAGS = { path: Path, circle: Circle, rect: Rect, line: Line, ellipse: Ellipse, polyline: Polyline } as unknown as Record<
  string,
  ComponentType<Record<string, string>>
>;

/** Çizgi ikon (marka sarısı varsayılan). */
export function Icon({ name, size = 22, color = Brand.yellow, strokeWidth = 2 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const els = ICONS[name] ?? ICONS.sparkles;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {(els as IconEl[]).map((el, i) => createElement(TAGS[el.t], { key: String(i), ...el.a }))}
    </Svg>
  );
}

export function iconForReason(reasonKey: string | null | undefined): IconName {
  const n = findReason(reasonKey)?.icon;
  return n && n in ICONS ? (n as IconName) : 'sparkles';
}

/** Sebep başına yumuşak zemin (düşük doygunluk, koyu) ve canlı ikon rengi. Tanımsız sebep marka sarısı kalır. */
export const REASON_TONES: Record<string, { bg: string; fg: string }> = {
  'dogum-gunu': { bg: '#3A2230', fg: '#FF8FB8' },
  'aksam-yemegi': { bg: '#3B2420', fg: '#FF8A6B' },
  kahve: { bg: '#3A2A1C', fg: '#F0A35E' },
  kahvalti: { bg: '#3A3217', fg: '#FFD04D' },
  'hali-saha': { bg: '#1F3324', fg: '#7BE08F' },
  konser: { bg: '#2E2442', fg: '#B9A0FF' },
  sohbet: { bg: '#1E2F3A', fg: '#74C8F0' },
  ozledim: { bg: '#3A1E26', fg: '#FF7A93' },
  'ev-misafirligi': { bg: '#3A3017', fg: '#F2B705' },
  'bebek-ziyareti': { bg: '#1F3535', fg: '#7FE0D0' },
  'aile-ziyareti': { bg: '#2B3A1E', fg: '#B5DE6A' },
  toplanti: { bg: '#262B38', fg: '#9DB4E8' },
  cenaze: { bg: '#262629', fg: '#C4C4CC' },
};

/** Buluşma sebebinin ikonu: yumuşak köşeli, sebebe özel tonlu kutu içinde yuvarlak uçlu çizgi. */
export function ReasonBadge({ reason, size = 44, active, style }: { reason: string | null | undefined; size?: number; active?: boolean; style?: ViewStyle }) {
  const tone = (reason ? REASON_TONES[reason] : undefined) ?? { bg: Brand.yellowSoft, fg: Brand.yellow };
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size * 0.4,
          backgroundColor: active ? Brand.black : tone.bg,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}>
      <Icon name={iconForReason(reason)} size={size * 0.56} color={active ? Brand.yellow : tone.fg} strokeWidth={1.9} />
    </View>
  );
}
