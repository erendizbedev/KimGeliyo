import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { EtkinlikSekmeleri, type EtkinlikSekmesi } from '@/components/kimgeliyo/etkinlik-listesi';
import { Icon } from '@/components/kimgeliyo/icon';
import { ListeIskelet } from '@/components/kimgeliyo/iskelet-kart';
import { SayfaBasligi, YuvarlakIkonDugme } from '@/components/sevdigim';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk, Ikon, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';

const SEKMELER: readonly EtkinlikSekmesi[] = ['siradaki', 'davetler', 'gecmis'];

/**
 * Alt menüdeki "Etkinlikler" (Sevdiğim Tasarım 46): büyük başlık + arama, Yaklaşan / Davetler / Geçmiş segmenti ve etkinlik kartları.
 * `?sekme=gecmis` ile doğrudan bir sekme açılır (Ana sayfa "Son etkinlikler → Tümü").
 */
export default function EtkinliklerScreen() {
  const now = useNow();
  const { session } = useAuth();
  const { events, eventsStatus, eventsError, refreshEvents, respond } = useKimGeliyo();
  const [araAcik, setAraAcik] = useState(false);
  const [arama, setArama] = useState('');
  const { sekme } = useLocalSearchParams<{ sekme?: string }>();
  const ilkSekme = SEKMELER.find((k) => k === sekme);
  useFocusEffect(
    useCallback(() => {
      void refreshEvents();
    }, [refreshEvents]),
  );

  return (
    <Screen header={<AppHeader back={false} />} onRefresh={refreshEvents}>
      <SayfaBasligi
        baslik="Etkinlikler"
        sag={
          <YuvarlakIkonDugme
            testID="etkinlik-ara-ac"
            ikon={araAcik ? 'x' : 'search'}
            etiket={araAcik ? 'Aramayı kapat' : 'Etkinlik ara'}
            onPress={() => {
              if (araAcik) setArama('');
              setAraAcik(!araAcik);
            }}
          />
        }
      />
      {araAcik ? (
        <View style={styles.ara}>
          <Icon name="search" size={Ikon.orta * ETKIN_OLCEK} color={Brand.textMuted} />
          <TextInput
            testID="etkinlik-ara"
            value={arama}
            onChangeText={setArama}
            accessibilityLabel="Etkinlik ya da yer ara"
            autoFocus
            placeholder="Etkinlik ya da yer ara"
            placeholderTextColor={Brand.textMuted}
            style={styles.araYazi}
            returnKeyType="search"
          />
        </View>
      ) : null}
      {eventsStatus === 'ready' ? (
        <EtkinlikSekmeleri
          key={ilkSekme ?? 'varsayilan'}
          events={events}
          me={session?.userId}
          now={now}
          respond={respond}
          refreshEvents={refreshEvents}
          arama={arama}
          ilkSekme={ilkSekme}
          onAramaTemizle={() => {
            setArama('');
            setAraAcik(false);
          }}
        />
      ) : eventsStatus === 'error' ? (
        <LoadError message={eventsError ?? ''} onRetry={refreshEvents} testID="etkinlikler-hata" />
      ) : (
        <ListeIskelet adet={5} etiket="Etkinlikler yükleniyor" testID="etkinlikler-iskelet" />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  ara: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b10,
    minHeight: TOUCH_MIN,
    paddingHorizontal: Bosluk.b16,
    marginBottom: Bosluk.b14,
    borderRadius: Kose.tam,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  araYazi: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.text, paddingVertical: Bosluk.b10 },
});
