import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';


import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { BildirimIzniKarti } from '@/components/kimgeliyo/bildirim-izni-karti';
import { Icon } from '@/components/kimgeliyo/icon';
import { etkinligiAc as open, etkinlikKumeleri } from '@/components/kimgeliyo/etkinlik-listesi';
import { AnaSayfaIskelet } from '@/components/kimgeliyo/iskelet-kart';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { useAuth } from '@/lib/auth';
import { useFollow } from '@/lib/follow-context';
import { gecenSure } from '@/lib/etkinlik-gruplari';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { needsParola, type KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { Bosluk, Kose } from '@/constants/olcu';
import { AnaSayfaOdakKarti } from '@/components/ana-sayfa/odak-karti';

/** "Başladı" kartındaki zil kutusu (sıcak mercan tonu). */
const CANLI_ZEMIN = Brand.coralSurface;
const CANLI_IKON = Brand.coral;

/** "Başladı" ve "Parolayı gir" kartları: bütün ana sayfa seçeneklerinde aynı. */
function CanliKartlar({ toClose, parolaBekleyen, now }: { toClose: KimGeliyoEvent[]; parolaBekleyen: KimGeliyoEvent[]; now: number }) {
  return (
    <>
      {toClose.map((e) => (
        <View key={e.id} style={styles.live}>
          <View style={styles.liveHead}>
            <View style={styles.liveIcon}>
              <Icon name="bell-ring" size={27} color={CANLI_IKON} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.liveTagRow}>
                <View style={styles.liveDot} />
                <Text style={styles.liveTag} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                  CANLI · {gecenSure(e.startsAt, now)} önce başladı
                </Text>
              </View>
              <Text style={styles.liveTitle} numberOfLines={2}>
                {e.title} başladı
              </Text>
            </View>
          </View>
          <Text style={styles.liveSub}>Kim geldi? Katılımı işaretle, etkinliği kapat.</Text>
          <Pressable
            onPress={() => open(e)}
            accessibilityRole="button"
            accessibilityLabel={`${e.title}: yoklamayı başlat`}
            style={({ pressed }) => [styles.liveBtn, pressed && { opacity: 0.85 }]}>
            <Text style={styles.liveBtnText} maxFontSizeMultiplier={1.2}>
              Yoklamayı başlat
            </Text>
            <Icon name="chevron-right" size={20} color={Brand.black} />
          </Pressable>
        </View>
      ))}

      {parolaBekleyen.map((e) => (
        <View key={`parola-${e.id}`} style={styles.live} testID="parola-gir-karti">
          <View style={styles.liveHead}>
            <View style={styles.liveIcon}>
              <Icon name="lock" size={25} color={CANLI_IKON} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.liveTagRow}>
                <View style={styles.liveDot} />
                <Text style={styles.liveTag} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                  CANLI · {gecenSure(e.startsAt, now)} önce başladı
                </Text>
              </View>
              <Text style={styles.liveTitle} numberOfLines={2}>
                {e.title} başladı
              </Text>
            </View>
          </View>
          <Text style={styles.liveSub}>Etkinlik başladı. Düzenleyenin verdiği parolayı gir.</Text>
          <Pressable
            onPress={() => open(e)}
            accessibilityRole="button"
            accessibilityLabel={`${e.title}: parolayı gir`}
            style={({ pressed }) => [styles.liveBtn, pressed && { opacity: 0.85 }]}>
            <Text style={styles.liveBtnText} maxFontSizeMultiplier={1.2}>
              Parolayı gir
            </Text>
            <Icon name="chevron-right" size={20} color={Brand.black} />
          </Pressable>
        </View>
      ))}
    </>
  );
}

/** Ana sayfa: Tasarım 300 "Odak kartı" (Fambo seçti, 18 Ara 2026: tasarim/ana-300/tasarim-300.png). */
export default function HomeScreen() {
  const now = useNow();
  const { profile, session } = useAuth();
  const { events, eventsStatus, eventsError, refreshEvents } = useKimGeliyo();
  const { refreshNotifications } = useFollow();
  useFocusEffect(
    useCallback(() => {
      refreshNotifications();
      void refreshEvents();
    }, [refreshNotifications, refreshEvents]),
  );
  const firstName = (profile?.full_name || profile?.username || '').split(' ')[0];
  const me = session?.userId;
  const { live: toClose } = etkinlikKumeleri(events, me, now);
  const parolaBekleyen = events.filter((e) => needsParola(e, now));
  const yenile = useCallback(() => Promise.all([refreshEvents(), refreshNotifications()]), [refreshEvents, refreshNotifications]);
  return (
    <Screen header={<AppHeader right={<ZilDugmesi />} />} onRefresh={yenile}>
      <Text style={styles.hello} maxFontSizeMultiplier={1.15} accessibilityRole="header">
        {firstName ? `Merhaba ${firstName},` : 'Merhaba,'}
      </Text>
      {eventsStatus === 'error' ? <LoadError message={eventsError ?? ''} onRetry={refreshEvents} testID="ana-sayfa-hata" /> : null}
      {eventsStatus !== 'ready' ? null : (
        <>
          <BildirimIzniKarti events={events} />
          <CanliKartlar toClose={toClose} parolaBekleyen={parolaBekleyen} now={now} />
          <AnaSayfaOdakKarti events={events} now={now} me={me} />
        </>
      )}
      {eventsStatus === 'loading' ? <AnaSayfaIskelet /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hello: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: YaziSatir.baslik, letterSpacing: 0.3, color: Brand.text },
  // "Başladı" kartı (Doktor seçti, 15 Ara 2026, tasarım 4 "Parlayan kart": tasarim/ana-sayfa/4-baslandi-parlayan-kart.png).
  live: {
    marginTop: Bosluk.b18,
    padding: Bosluk.b18,
    borderRadius: Kose.k16,
    borderWidth: 2,
    borderColor: Brand.yellow,
    backgroundColor: Brand.surface,
    boxShadow: `0 0 18px 2px ${Brand.yellowA35}`,
  },
  liveHead: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10 },
  liveIcon: { width: 48, height: 48, borderRadius: 19, backgroundColor: CANLI_ZEMIN, alignItems: 'center', justifyContent: 'center' },
  liveTagRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6 },
  liveDot: { width: 8, height: 8, borderRadius: Kose.k4, backgroundColor: Brand.danger },
  liveTag: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 0.8, color: Brand.danger },
  liveTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.text, marginTop: Bosluk.b2 },
  liveSub: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textMuted, marginTop: Bosluk.b12 },
  liveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b8,
    minHeight: 46,
    marginTop: Bosluk.b14,
    borderRadius: Kose.k12,
    backgroundColor: Brand.yellow,
  },
  liveBtnText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.black },
});
