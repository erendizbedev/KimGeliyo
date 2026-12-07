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

/** Buluşma sebebinin ikonu: koyu kutu içinde sarı çizgi. */
export function ReasonBadge({ reason, size = 44, active, style }: { reason: string | null | undefined; size?: number; active?: boolean; style?: ViewStyle }) {
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size * 0.3,
          backgroundColor: active ? Brand.black : Brand.yellowSoft,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}>
      <Icon name={iconForReason(reason)} size={size * 0.52} color={Brand.yellow} />
    </View>
  );
}
