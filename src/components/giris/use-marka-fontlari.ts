import { useFonts } from 'expo-font';

import { MarkaFont } from '@/constants/marka';

/** Giriş ekranlarının yazı tiplerini yükler; hazır olunca true döner. */
export function useMarkaFontlari() {
  const [yuklendi, hata] = useFonts({
    [MarkaFont.baslik]: require('@/assets/fonts/Anton.ttf'),
    [MarkaFont.normal]: require('@/assets/fonts/Inter-Regular.ttf'),
    [MarkaFont.orta]: require('@/assets/fonts/Inter-Medium.ttf'),
    [MarkaFont.kalin]: require('@/assets/fonts/Inter-SemiBold.ttf'),
  });
  return yuklendi || hata != null;
}
