/** Kim Geliyo! marka renkleri ve yazı tipleri. Değerler tek kaynaktan gelir: src/constants/brand.ts. */
import { Brand, BrandFonts } from './brand';

export const Marka = {
  siyah: Brand.black,
  sari: Brand.yellow,
  koyuSari: Brand.yellowDark,
  kanat: Brand.wing,
  cerceve: Brand.surface,
  krem: Brand.text,
  gri: Brand.textMuted,
  soluk: Brand.textFaint,
  ayrac: Brand.line,
} as const;

export const MarkaFont = {
  baslik: BrandFonts.heading,
  /** Logo yazısı ve büyük sayılar */
  baslikKalin: BrandFonts.headingBold,
  normal: BrandFonts.body,
  orta: BrandFonts.bodyMedium,
  kalin: BrandFonts.bodySemiBold,
} as const;
