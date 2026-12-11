import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Brand } from '@/constants/brand';

export type ProfilIkonAdi = 'ayar' | 'kisi' | 'kilit' | 'goz' | 'ses' | 'cikis' | 'kamera';

/** Profil ve Ayarlar ekranlarındaki çizgi ikonlar. */
export function ProfilIkon({ ad, size = 20, color = Brand.yellow }: { ad: ProfilIkonAdi; size?: number; color?: string }) {
  const p = { stroke: color, strokeWidth: 2, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {ad === 'ayar' ? (
        <>
          <Circle cx={12} cy={12} r={3} {...p} />
          <Path
            {...p}
            d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
          />
        </>
      ) : null}
      {ad === 'kisi' ? (
        <>
          <Circle cx={12} cy={8} r={4} {...p} />
          <Path {...p} d="M4 21c1-5 5-7 8-7s7 2 8 7" />
        </>
      ) : null}
      {ad === 'kilit' ? (
        <>
          <Rect x={5} y={11} width={14} height={10} rx={2} {...p} />
          <Path {...p} d="M8 11V7a4 4 0 0 1 8 0v4" />
        </>
      ) : null}
      {ad === 'goz' ? (
        <>
          <Path {...p} d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
          <Circle cx={12} cy={12} r={3} {...p} />
        </>
      ) : null}
      {ad === 'ses' ? <Path {...p} d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" /> : null}
      {ad === 'cikis' ? <Path {...p} d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11" /> : null}
      {ad === 'kamera' ? (
        <>
          <Path {...p} d="M4 8h3l2-3h6l2 3h3v11H4z" />
          <Circle cx={12} cy={13} r={3.5} {...p} />
        </>
      ) : null}
    </Svg>
  );
}
