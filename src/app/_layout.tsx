import { DarkTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { ConnectionErrorScreen } from '@/components/error-screens';
import { KurtarmaKoduModal } from '@/components/kurtarma-kodu';
import { OnayPenceresi } from '@/components/takip/onay-penceresi';
import { useBrandFonts } from '@/hooks/use-brand-fonts';
import { AuthProvider, useAuth } from '@/lib/auth';
import { ErisilebilirlikAgaci, ErisilebilirlikProvider } from '@/lib/erisilebilirlik-context';
import { kurHataYakalayici, setEkran } from '@/lib/hata-raporu';
import { sesleriHazirla } from '@/lib/ses';

// Beklenmeyen çökmede beyaz ekran yerine "Tekrar dene" ekranı.
export { AppErrorBoundary as ErrorBoundary } from '@/components/error-screens';

SplashScreen.preventAutoHideAsync().catch(() => {});
// Açılış resmi ilk ekrana kısa bir geçişle kapanır (varsayılan 400 ms).
SplashScreen.setOptions({ duration: 180 });

// Yakalanmamış hatalar sunucuya raporlanır (POST /hata), sonra React Native'in kendi yakalayıcısı çalışır.
kurHataYakalayici();

const SES_HAZIRLIK_GECIKMESI_MS = 1200;

function RootNavigator() {
  const { session, profileStatus, loading, restoring, refreshProfile, signOut } = useAuth();
  const pathname = usePathname();

  useEffect(() => {
    setEkran(pathname);
  }, [pathname]);

  useEffect(() => {
    if (loading) return;
    SplashScreen.hideAsync().catch(() => {});
    // Sesler ilk ekrandan sonra hazırlanır: açılışı yavaşlatmaz, ilk dokunuşta da beklemez.
    const t = setTimeout(sesleriHazirla, SES_HAZIRLIK_GECIKMESI_MS);
    return () => clearTimeout(t);
  }, [loading]);

  if (loading) return null;

  // Oturum anahtarı varsa ana ekran, profil sunucudan gelirken iskeletiyle açılır; açılış resmi ağı beklemez.
  const signedIn = !!session || restoring;

  // Oturum var ama sunucuya ulaşılamadı (profil telefonda saklanmaz): "Tekrar dene" ekranı.
  if (profileStatus === 'offline') {
    return <ConnectionErrorScreen onRetry={refreshProfile} onSignOut={signOut} />;
  }

  return (
    <>
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        {/* Giriş yapılmış bölüm: sol üstte çekmece menü (src/app/(app)/_layout.tsx) */}
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
    {/* Üye olunca / şifre sıfırlanınca / yeni kod alınınca bir kez gösterilen kurtarma kodu */}
    <KurtarmaKoduModal />
    {/* Silme, çıkış ve vazgeçme soruları (confirmAction) */}
    <OnayPenceresi />
    </>
  );
}

export default function RootLayout() {
  // Android'de yazı tipleri APK'ya gömülü: bekleme yok. Web'de tarayıcıda yüklenir.
  const fontsLoaded = useBrandFonts();

  if (!fontsLoaded) return null;

  return (
    <ThemeProvider value={DarkTheme}>
      {/* Yazı boyutu ve yüksek kontrast (Ayarlar): açılışta telefondan okunur; değişince gezinti ağacı yeniden çizilir. */}
      <ErisilebilirlikProvider>
        <AuthProvider>
          <ErisilebilirlikAgaci>
            <RootNavigator />
          </ErisilebilirlikAgaci>
        </AuthProvider>
      </ErisilebilirlikProvider>
    </ThemeProvider>
  );
}
