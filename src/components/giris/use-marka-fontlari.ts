import { useBrandFonts } from '@/hooks/use-brand-fonts';

/** Giriş ekranlarının yazı tipleri hazır mı (Android'de gömülü olduğu için hep hazır). */
export function useMarkaFontlari() {
  return useBrandFonts();
}
