import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { EtkinlikSekmeleri, etkinlikKumeleri } from '@/components/kimgeliyo/etkinlik-listesi';
import { SayfaBasligi, SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { haftaBasi } from '@/lib/zaman-secici';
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

  // Alt satır: bu haftaki buluşma sayısı ve yanıt bekleyen davetler.
  const { invites } = etkinlikKumeleri(events, session?.userId, now);
  const pzt = haftaBasi(new Date(now)).getTime();
  const buHafta = events.filter((e) => {
    const t = Date.parse(e.startsAt);
    return t >= pzt && t < pzt + 7 * 86400e3;
  }).length;
  const ozet = eventsStatus === 'ready' ? `Bu hafta ${buHafta} buluşma, ${invites.length} davet açık.` : '';

  return (
    // Yeni-1 tasarımı 7: yerel ölçek, kaydırma yok (liste sayfalanır); sağ üstte zil.
    <Screen sigdir header={<AppHeader back={false} right={<ZilDugmesi />} />} footer={<SiteYazisi />}>
      <SayfaBasligi alt={ozet}>Etkinlikler</SayfaBasligi>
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

