import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text } from 'react-native';

import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { EtkinlikSekmeleri } from '@/components/kimgeliyo/etkinlik-listesi';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { Brand } from '@/constants/brand';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';

/** Alt menüdeki "Etkinlikler" (tasarım 21, ana sayfa dili): büyük başlık, Sıradaki / Davetler / Geçmiş sekmeleri (sunucudan). */
export default function EtkinliklerScreen() {
  const now = useNow();
  const { session } = useAuth();
  const { events, eventsStatus, eventsError, refreshEvents, respond } = useKimGeliyo();
  useFocusEffect(
    useCallback(() => {
      void refreshEvents();
    }, [refreshEvents]),
  );

  return (
    // Üst çubuk ana sayfanınki gibi (logosuz): solda menü, sağda zil; başlık sayfanın içinde büyük yazı.
    <Screen header={<AppHeader title="" back={false} right={<ZilDugmesi />} />}>
      <Text style={styles.title} maxFontSizeMultiplier={1.15} accessibilityRole="header">
        Etkinlikler
      </Text>
      {eventsStatus === 'ready' ? (
        <EtkinlikSekmeleri events={events} me={session?.userId} now={now} respond={respond} refreshEvents={refreshEvents} />
      ) : eventsStatus === 'error' ? (
        <LoadError message={eventsError ?? ''} onRetry={refreshEvents} testID="etkinlikler-hata" />
      ) : (
        <Body>Yükleniyor…</Body>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Ana sayfadaki "Merhaba …," selamıyla aynı yazı.
  title: { fontFamily: 'Anton', fontSize: 32, lineHeight: 38, letterSpacing: 0.3, color: Brand.text },
});
