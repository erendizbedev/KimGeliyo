import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';

/**
 * Menü ikonları, Tasarım 28 "Kapı geometrisi" (Fambo seçti, 18 Ara 2026).
 * Hepsi 24'lük ızgarada, tek çizgi kalınlığı (2,25), köşeli uç ve birleşim.
 * Yalnız alt menü ve yan menüde kullanılır; üstteki bildirim zili (Tasarım 31) de buradadır.
 * Alttaki sarı "etkinlik oluştur" zili, logo ve etkinlik ikonları bu dosyada değildir.
 */
export type MenuIkonAdi = 'ev' | 'takvim' | 'arkadaslar' | 'profil' | 'kapi' | 'yildiz' | 'tac' | 'soru' | 'terazi' | 'sohbet' | 'cikis' | 'zil';

export const MENU_IKON_CIZGI = 2.25;

function Cizim({ ad, renk }: { ad: MenuIkonAdi; renk: string }) {
  switch (ad) {
    case 'ev':
      return <Path d="M3.5 10.5 12 4l8.5 6.5V19.5a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5a1.5 1.5 0 0 1-1.5-1.5z" />;
    case 'takvim':
      return (
        <>
          <Rect x={3.5} y={5} width={17} height={15.5} rx={2.5} />
          <Line x1={3.5} y1={10} x2={20.5} y2={10} />
          <Line x1={8} y1={3} x2={8} y2={7} />
          <Line x1={16} y1={3} x2={16} y2={7} />
        </>
      );
    case 'arkadaslar':
      return (
        <>
          <Circle cx={9} cy={8} r={3.5} />
          <Path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6z" />
          <Circle cx={17} cy={9} r={2.5} />
          <Path d="M17.5 14c2.4.3 4 2.2 4 5.5" />
        </>
      );
    case 'profil':
      return (
        <>
          <Circle cx={12} cy={8} r={4} />
          <Path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" />
        </>
      );
    case 'kapi':
      return (
        <>
          <Rect x={6} y={3} width={12} height={18} rx={1.5} />
          <Circle cx={14.5} cy={12.5} r={1} fill={renk} />
          <Line x1={3} y1={21} x2={21} y2={21} />
        </>
      );
    case 'yildiz':
      return <Path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />;
    case 'tac':
      return (
        <>
          <Path d="M3.5 8l4.5 4 4-6 4 6 4.5-4-1.5 10h-14z" />
          <Line x1={5} y1={21} x2={19} y2={21} />
        </>
      );
    case 'soru':
      return (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7" />
          <Circle cx={12} cy={17} r={1} fill={renk} />
        </>
      );
    case 'terazi':
      return (
        <>
          <Line x1={12} y1={4} x2={12} y2={20} />
          <Line x1={5} y1={7} x2={19} y2={7} />
          <Path d="M5 7 2 13a3 3 0 0 0 6 0z" />
          <Path d="M19 7l-3 6a3 3 0 0 0 6 0z" />
          <Line x1={8} y1={20} x2={16} y2={20} />
        </>
      );
    case 'sohbet':
      return <Path d="M4.5 4.5h15a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5H11l-5 4v-4H4.5A1.5 1.5 0 0 1 3 15.5V6a1.5 1.5 0 0 1 1.5-1.5z" />;
    case 'zil':
      return (
        <>
          <Path d="M6 9a6 6 0 0 1 12 0c0 6 2 8 2 8H4s2-2 2-8z" />
          <Line x1={10} y1={21} x2={14} y2={21} />
        </>
      );
    case 'cikis':
      return (
        <>
          <Path d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10" />
          <Line x1={10} y1={12} x2={20} y2={12} />
          <Polyline points="16 8 20 12 16 16" />
        </>
      );
  }
}

export function MenuIkon({ ad, renk, boyut = 24 }: { ad: MenuIkonAdi; renk: string; boyut?: number }) {
  return (
    <Svg width={boyut} height={boyut} viewBox="0 0 24 24" fill="none" stroke={renk} strokeWidth={MENU_IKON_CIZGI} strokeLinecap="square" strokeLinejoin="miter">
      <Cizim ad={ad} renk={renk} />
    </Svg>
  );
}
