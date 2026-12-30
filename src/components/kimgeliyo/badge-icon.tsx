import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/**
 * Rozet ikonu, "Renkli madalyon" stili (Fambo seçti, 12 Aralık 2026; docs/tasarim/rozet-madalyon/):
 * her rozet kendi parlak renginde dolu bir yuvarlak, koyu bir boşlukla ayrılmış ince halka
 * (aynı rengin açık tonu) ve içinde koyu çizgi ikon. Alınmamış rozet koyu dolgulu, kesik gri
 * halkalı, gri ikonlu ve sağ altında küçük bir kilit var.
 */

// İkonlar: Tabler Icons (MIT lisansı, https://tabler.io/icons; THIRD_PARTY_NOTICES.md), 24x24 çizgi yolları.
const TABLER: Record<string, readonly string[]> = {
  // heart-handshake
  'sozune-sadik': [
    'M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572',
    'M12 6l-3.293 3.293a1 1 0 0 0 0 1.414l.543 .543c.69 .69 1.81 .69 2.5 0l1 -1a3.182 3.182 0 0 1 4.5 0l2.25 2.25',
    'M12.5 15.5l2 2',
    'M15 13l2 2',
  ],
  // door-enter
  'kesin-gelir': ['M13 12v.01', 'M3 21h18', 'M5 21v-16a2 2 0 0 1 2 -2h6m4 10.5v7.5', 'M21 7h-7m3 -3l-3 3l3 3'],
  // friends
  'gercek-dost': [
    'M7 5m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
    'M5 22v-5l-1 -1v-4a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4l-1 1v5',
    'M17 5m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
    'M15 22v-4h-2l2 -6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1l2 6h-2v4',
  ],
  // crown
  'ortamin-aranani': ['M12 6l4 6l5 -4l-2 10h-14l-2 -10l5 4z'],
};

/** Katalogda olmayan (sunucuya sonradan eklenen) rozet için: Tabler award. */
const DIGER_IKON: readonly string[] = [
  'M12 9m-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0',
  'M12 15l3.4 5.89l1.598 -3.233l3.598 .232l-3.4 -5.889',
  'M6.802 12l-3.4 5.89l3.598 -.233l1.598 3.232l3.4 -5.889',
];

/** Tabler lock: alınmamış rozetin köşesindeki kilit. */
const KILIT: readonly string[] = [
  'M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6z',
  'M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0',
  'M8 11v-4a4 4 0 1 1 8 0v4',
];

/** Rozet renkleri: dolgu ve halka (halka, dolgunun yarı yarıya beyazla açılmış hali; tasarımdaki gibi). */
export const BADGE_COLORS: Record<string, { fill: string; ring: string }> = {
  'sozune-sadik': { fill: '#3DD68C', ring: '#9EEBC5' },
  'kesin-gelir': { fill: '#4DA3FF', ring: '#A6D1FF' },
  'gercek-dost': { fill: '#FF6B95', ring: '#FFB5CA' },
  'ortamin-aranani': { fill: '#A983FF', ring: '#D4C1FF' },
  organizator: { fill: '#F3C350', ring: '#FBE3A4' },
};

/** Katalogda olmayan rozetin rengi: marka vurgusu. */
const DIGER_RENK = { fill: '#E8B64C', ring: '#F4DBA6' };

/** Madalyon içindeki koyu çizgi rengi (zemin rengi). */
const IKON_KOYU = '#1A1816';
/** Alınmamış rozet: koyu dolgu, kesik gri halka, gri ikon; kilit koyu yuvarlak içinde. */
const KILITLI = { fill: '#2E2A26', ring: '#5A544D', icon: '#8A8278', lockBg: '#1A1816', lockRing: '#6E665C', lockIcon: '#B3AB9B' };

/** 24x24'lük Tabler çizimini (x, y) noktasına `size` boyunda çizer. */
function TablerIcon({ paths, color, x, y, size, sw = 2 }: { paths: readonly string[]; color: string; x: number; y: number; size: number; sw?: number }) {
  return (
    <G
      transform={`translate(${x} ${y}) scale(${size / 24})`}
      fill="none"
      stroke={color}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round">
      {paths.map((d, i) => (
        <Path key={i} d={d} />
      ))}
    </G>
  );
}

/** Organizatör: altın zeminde kraliyet tacı (Fambo seçti: Tasarım 1101, 30 Aralık 2026). */
const ORGANIZATOR = 'organizator';
const ALTIN = { ust: '#FFE394', alt: '#E9AE2E' };

/** Kapalı kraliyet tacı; `color` tacın, `gap` kemer çizgileriyle taşların (zeminin) rengidir. */
function KraliyetTaci({ color, gap }: { color: string; gap: string }) {
  return (
    <G transform="translate(24 25.4) scale(1.12)">
      <Path d="M0 -12.4v4.4M-1.8 -10.6h3.6" fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      <Circle cx={0} cy={-6.6} r={1.7} fill={color} />
      <Path
        d="M-8.6 4.6C-13 -1 -11.4 -6.4 -6.6 -6.4C-3.6 -6.4 -1.2 -5.4 0 -3.8C1.2 -5.4 3.6 -6.4 6.6 -6.4C11.4 -6.4 13 -1 8.6 4.6Z"
        fill={color}
      />
      <Path
        d="M0 -3.6V4.4M-4.6 4.4C-7.4 0 -7.2 -3.6 -5 -6M4.6 4.4C7.4 0 7.2 -3.6 5 -6"
        fill="none"
        stroke={gap}
        strokeWidth={1.1}
      />
      <Rect x={-9.4} y={5.4} width={18.8} height={4.4} rx={1.3} fill={color} />
      <Path d="M0 5.9L1.8 7.6L0 9.3L-1.8 7.6Z" fill={gap} />
      <Circle cx={-5.6} cy={7.6} r={1.1} fill={gap} />
      <Circle cx={5.6} cy={7.6} r={1.1} fill={gap} />
    </G>
  );
}

type Props = {
  badgeKey: string;
  earned: boolean;
  /** Genişlik ve yükseklik (dp); madalyon kare kutuya çizilir. */
  size: number;
};

/** Görünüm kutusu kare (eski kapı tabelası 256/280 idi). */
export const BADGE_ICON_RATIO = 1;

export function BadgeIcon({ badgeKey, earned, size }: Props) {
  const color = BADGE_COLORS[badgeKey] ?? DIGER_RENK;
  const paths = TABLER[badgeKey] ?? DIGER_IKON;
  const tacli = badgeKey === ORGANIZATOR;
  return (
    <Svg width={size} height={size * BADGE_ICON_RATIO} viewBox="0 0 48 48" accessible={false}>
      {tacli && earned ? (
        <Defs>
          <LinearGradient id="rozet-altin" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={ALTIN.ust} />
            <Stop offset="1" stopColor={ALTIN.alt} />
          </LinearGradient>
        </Defs>
      ) : null}
      {/* ince halka; dolguyla arasındaki 2 birimlik boşluk arkadaki koyu zemini gösterir */}
      <Circle
        cx={24}
        cy={24}
        r={22.5}
        fill="none"
        stroke={earned ? color.ring : KILITLI.ring}
        strokeWidth={2}
        strokeDasharray={earned ? undefined : '4 3'}
      />
      <Circle cx={24} cy={24} r={19.5} fill={earned ? (tacli ? 'url(#rozet-altin)' : color.fill) : KILITLI.fill} />
      {tacli ? (
        <KraliyetTaci color={earned ? IKON_KOYU : KILITLI.icon} gap={earned ? color.fill : KILITLI.fill} />
      ) : (
        <TablerIcon paths={paths} color={earned ? IKON_KOYU : KILITLI.icon} x={13} y={13} size={22} />
      )}
      {earned ? null : (
        <G>
          <Circle cx={39.5} cy={39.5} r={8} fill={KILITLI.lockBg} stroke={KILITLI.lockRing} strokeWidth={1} />
          <TablerIcon paths={KILIT} color={KILITLI.lockIcon} x={34} y={34} size={11} sw={2.6} />
        </G>
      )}
    </Svg>
  );
}
