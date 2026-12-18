import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, TOUCH_MIN } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';
import { report } from '@/lib/hata-raporu';

// Bu ekranlar özel yazı tipi kullanmaz: yazı tipi yüklenemese bile görünsünler.

type MessageScreenProps = {
  title: string;
  message: string;
  actionLabel: string;
  onAction: () => void | Promise<void>;
  secondaryLabel?: string;
  onSecondary?: () => void | Promise<void>;
};

function MessageScreen({ title, message, actionLabel, onAction, secondaryLabel, onSecondary }: MessageScreenProps) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Hata açılışta olduysa splash ekranı açık kalmasın.
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  async function run(fn: () => void | Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch {
      // Tekrar dene başarısız olursa ekran yerinde kalır.
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.root} accessibilityRole="alert">
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={() => run(onAction)}
        disabled={busy}
        accessibilityRole="button">
        {busy ? <ActivityIndicator color={Brand.black} /> : <Text style={styles.buttonText}>{actionLabel}</Text>}
      </Pressable>
      {secondaryLabel && onSecondary ? (
        <Pressable style={styles.link} onPress={() => run(onSecondary)} accessibilityRole="button">
          <Text style={styles.linkText}>{secondaryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Kısa bekleme ekranı (ör. girişten sonra profil yüklenirken). */
export function LoadingScreen() {
  return (
    <View style={styles.root} accessibilityLabel="Yükleniyor">
      <ActivityIndicator size="large" color={Brand.yellow} />
    </View>
  );
}

/** Beklenmeyen bir çökme olduğunda beyaz ekran yerine gösterilir (Expo Router ErrorBoundary). */
export function AppErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  if (__DEV__) console.error(error);
  useEffect(() => {
    // Kullanıcı çökme ekranını gördü: ölümcül sayılır (aynı hata oturumda bir kez gider).
    report(error, { fatal: true }).catch(() => {});
  }, [error]);
  return (
    <MessageScreen
      title="Bir şeyler ters gitti"
      message="Beklenmeyen bir hata oluştu. Tekrar deneyebilirsin."
      actionLabel="Tekrar dene"
      onAction={retry}
    />
  );
}

/** Oturum var ama sunucuya ulaşılamadı (bilgiler telefonda saklanmaz). */
export function ConnectionErrorScreen({ onRetry, onSignOut }: { onRetry: () => Promise<void>; onSignOut: () => Promise<void> }) {
  return (
    <MessageScreen
      title="Sunucuya ulaşılamadı"
      message="Bilgilerin Kim Geliyo? sunucusunda duruyor ve şu an okunamadı. İnternet bağlantını kontrol edip tekrar dene."
      actionLabel="Tekrar dene"
      onAction={onRetry}
      secondaryLabel="Çıkış yap"
      onSecondary={onSignOut}
    />
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.black,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Bosluk.b32,
    gap: Bosluk.b16,
  },
  title: { color: Brand.text, fontSize: Yazi.altBaslik, fontWeight: '800', textAlign: 'center' },
  message: { color: Brand.textMuted, fontSize: Yazi.vurgu, lineHeight: YaziSatir.vurgu, textAlign: 'center' },
  button: {
    marginTop: Bosluk.b8,
    minHeight: TOUCH_MIN,
    minWidth: 200,
    paddingHorizontal: Bosluk.b24,
    borderRadius: Kose.k12,
    backgroundColor: Brand.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
  buttonText: { color: Brand.black, fontSize: Yazi.vurgu, fontWeight: '800' },
  link: { minHeight: TOUCH_MIN, justifyContent: 'center', paddingHorizontal: Bosluk.b16 },
  linkText: { color: Brand.yellow, fontSize: Yazi.govde, fontWeight: '600' },
});
