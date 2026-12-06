import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { brandFontAssets } from '@/constants/brand';
import { ConnectionErrorScreen, LoadingScreen } from '@/components/error-screens';
import { AuthProvider, useAuth } from '@/lib/auth';

// Beklenmeyen çökmede beyaz ekran yerine "Tekrar dene" ekranı.
export { AppErrorBoundary as ErrorBoundary } from '@/components/error-screens';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { session, profile, profileStatus, profileChecked, loading, refreshProfile, signOut } = useAuth();

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return null;

  const signedIn = !!session;
  const profileReady = !!profile?.username;

  // Profil alınamadıysa (çevrimdışı ilk açılış) "profil oluştur"a yanlışlıkla düşme.
  if (signedIn && !profile && profileStatus === 'error') {
    return <ConnectionErrorScreen onRetry={refreshProfile} onSignOut={signOut} />;
  }
  // Giriş yapıldı, profil henüz gelmedi: "profil oluştur" ekranı bir an görünüp kaybolmasın.
  if (signedIn && !profileChecked) {
    return <LoadingScreen />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !profileReady}>
        <Stack.Screen name="profil-olustur" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && profileReady}>
        {/* Giriş yapılmış bölüm: sol üstte çekmece menü (src/app/(app)/_layout.tsx) */}
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts(brandFontAssets);

  if (!fontsLoaded) return null;

  return (
    <ThemeProvider value={DarkTheme}>
      <AuthProvider>
        <AnimatedSplashOverlay />
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}
