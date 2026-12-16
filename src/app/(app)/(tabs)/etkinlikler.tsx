import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { EtkinlikSekmeleri } from '@/components/kimgeliyo/etkinlik-listesi';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { SayfaBasligi } from '@/components/kimgeliyo/sayfa-ui';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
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
    <Screen header={<AppHeader back={false} right={<ZilDugmesi />} />} onRefresh={refreshEvents}>
      <SayfaBasligi>Etkinlikler</SayfaBasligi>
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

