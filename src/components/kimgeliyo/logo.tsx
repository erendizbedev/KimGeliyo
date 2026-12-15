import { SvgXml } from 'react-native-svg';

import { LOGO_YAZI_ORAN, logoYaziSvg } from '@/components/kimgeliyo/logo-yazi';

/** Resmi logo yazısı "KimGeliyo?" (Kim krem, Geliyo sarı, ? krem). Bütün ekranların üst çubuğunda aynı. */
export function LogoYazi({ yukseklik = 28 }: { yukseklik?: number }) {
  return <SvgXml xml={logoYaziSvg()} height={yukseklik} width={yukseklik * LOGO_YAZI_ORAN} />;
}
