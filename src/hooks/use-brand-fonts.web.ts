import { useFonts } from 'expo-font';

/** Web: tarayıcıda yazı tiplerini çalışma anında yükler. Hata olursa sistem yazı tipiyle devam eder. */
export function useBrandFonts(): boolean {
  const [loaded, error] = useFonts({
    Anton: require('@/assets/fonts/Anton.ttf'),
    'BricolageGrotesque-Medium': require('@/assets/fonts/BricolageGrotesque-Medium.ttf'),
    'BricolageGrotesque-SemiBold': require('@/assets/fonts/BricolageGrotesque-SemiBold.ttf'),
    'Inter-Regular': require('@/assets/fonts/Inter-Regular.ttf'),
    'Inter-Medium': require('@/assets/fonts/Inter-Medium.ttf'),
    'Inter-SemiBold': require('@/assets/fonts/Inter-SemiBold.ttf'),
    'Inter-Bold': require('@/assets/fonts/Inter-Bold.ttf'),
  });
  return loaded || error != null;
}
