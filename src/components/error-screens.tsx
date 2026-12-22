import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { IconName } from '@/components/kimgeliyo/icon-data';
import { AuroraArkaPlan, CizgiDugme, GradyanDugme, IkonKutu, LogoYazi } from '@/components/sevdigim';
import { Brand, BrandFonts, type PastelTon } from '@/constants/brand';
import { Bosluk, SAYFA_KENAR } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { report } from '@/lib/hata-raporu';

// Yazı tipleri APK'ya gömülüdür; bulunamazsa sistem yazısı kullanılır, ekran yine görünür.
// Oturum, gezinti ve güvenli alan bağlamı kullanılmaz: çökme bunların dışında da olabilir.

type MessageScreenProps = {
  ikon: IconName;
  ton: PastelTon;
  title: string;
  message: string;
  /** Deneme sonuçsuz kalınca (ekran hâlâ açıksa) açıklamanın yerine geçer. */
  retryMessage?: string;
  actionLabel: string;
  onAction: () => void | Promise<void>;
  secondaryLabel?: string;
  onSecondary?: () => void | Promise<void>;
};

function MessageScreen({ ikon, ton, title, message, retryMessage, actionLabel, onAction, secondaryLabel, onSecondary }: MessageScreenProps) {
  const [busy, setBusy] = useState(false);
  const [denendi, setDenendi] = useState(false);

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
      setDenendi(true);
    }
  }

  return (
    <View style={styles.root}>
      <AuroraArkaPlan />
      <ScrollView contentContainerStyle={styles.icerik} showsVerticalScrollIndicator={false}>
        <LogoYazi boyut={Yazi.sayfa + 2} />
        <View style={styles.orta}>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <IkonKutu ikon={ikon} ton={ton} boyut={88} />
          </View>
          <Text style={styles.title} maxFontSizeMultiplier={1.15} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.message} maxFontSizeMultiplier={1.3} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {denendi && retryMessage ? retryMessage : message}
          </Text>
          <View style={styles.dugmeler}>
            <GradyanDugme testID="hata-tekrar" etiket={actionLabel} yukleniyor={busy} onPress={() => void run(onAction)} />
            {secondaryLabel && onSecondary ? <CizgiDugme testID="hata-ikinci" etiket={secondaryLabel} kapali={busy} onPress={() => void run(onSecondary)} /> : null}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/** Kısa bekleme ekranı (ör. girişten sonra profil yüklenirken). */
export function LoadingScreen() {
  return (
    <View style={[styles.root, styles.bekle]} accessibilityLabel="Yükleniyor">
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
      ikon="info"
      ton="lavanta"
      message="Beklenmedik bir sorun çıktı. Kayıtlı bilgilerin yerinde duruyor. Tekrar dene; olmazsa uygulamayı kapatıp yeniden aç."
      actionLabel="Tekrar dene"
      onAction={retry}
    />
  );
}

/** Oturum var ama sunucuya ulaşılamadı (bilgiler telefonda saklanmaz). */
export function ConnectionErrorScreen({ onRetry, onSignOut }: { onRetry: () => Promise<void>; onSignOut: () => Promise<void> }) {
  return (
    <MessageScreen
      ikon="wifi-off"
      ton="seftali"
      title="Bağlantı kurulamadı"
      message="Etkinliklerin ve davetlerin yerinde duruyor. İnternetini kontrol edip tekrar dene."
      retryMessage="Hâlâ bağlanamadık. İnternetin açıksa sorun bizde olabilir; birkaç dakika sonra yeniden dene."
      actionLabel="Tekrar dene"
      onAction={onRetry}
      secondaryLabel="Çıkış yap"
      onSecondary={onSignOut}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Brand.black },
  bekle: { alignItems: 'center', justifyContent: 'center' },
  icerik: { flexGrow: 1, alignItems: 'center', paddingHorizontal: SAYFA_KENAR, paddingTop: Bosluk.b56, paddingBottom: Bosluk.b56 },
  orta: { flexGrow: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b10, paddingVertical: Bosluk.b24 },
  title: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayac, lineHeight: 36, letterSpacing: -0.6, color: Brand.text, textAlign: 'center', marginTop: Bosluk.b8 },
  message: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.textMuted, textAlign: 'center' },
  dugmeler: { alignSelf: 'stretch', gap: Bosluk.b10, marginTop: Bosluk.b18 },
});
