import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorText } from '@/components/auth-ui';
import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { openPerson } from '@/components/kimgeliyo/person';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { ListeKarti, SayfaBasligi, Sayfalayici, SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { SegmentTabs } from '@/components/kimgeliyo/segment-tabs';
import { KartEtiketi, YeniKart } from '@/components/kimgeliyo/yeni-ui';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { notificationEventId, notificationText, timeAgo, type AppNotification } from '@/lib/people-service';
import { Bosluk, Kose } from '@/constants/olcu';

/** Bir sayfadaki bildirim satırı: ekran kaydırılmaz, fazlası sayfalanır. */
const SAYFA_SATIR = 4;

type Sekme = 'tumu' | 'istek' | 'davet';

/**
 * Bildirimler (ana ekrandaki zil), sunucudan: takip istekleri ve kabulleri, etkinlik davetleri,
 * yanıtlar, iptal, kapanış ve yorumlar. Bekleyen istek alttaki odak kartında Kabul et / Reddet ile yanıtlanır.
 * Dokunulan bildirim okunmuş sayılır; etkinlik bildirimi etkinliği açar (silindiyse bir şey açmaz).
 * Kişisel mesaj yoktur. Bildirimler yalnızca uygulama içindedir (push yok).
 * Yeni-1 tasarım 14: kaydırma yok; Tümü / İstekler / Davetler sekmeleri, liste sayfalanır.
 */
export default function NotificationsScreen() {
  const { notifications, unread, requests, refreshNotifications, markNotificationsRead, markNotificationRead, acceptRequest, rejectRequest } =
    useFollow();
  const [status, setStatus] = useState<{ loaded: boolean; error: string }>({ loaded: false, error: '' });
  const [actionError, setActionError] = useState('');
  const [answered, setAnswered] = useState<Record<string, 'accepted' | 'rejected'>>({});
  const [sekme, setSekme] = useState<Sekme>('tumu');
  const [sayfa, setSayfa] = useState(0);
  const now = useNow(60_000);

  // Ekran açılınca (ve her dönüşte) sunucudan tazelenir.
  const load = useCallback(async () => {
    const error = await refreshNotifications();
    setStatus({ loaded: true, error });
  }, [refreshNotifications]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  /** Dokununca: okundu say, etkinliği ya da profili aç. */
  function openNotification(n: AppNotification) {
    void markNotificationRead(n.id);
    if (n.type.startsWith('event_')) {
      const eventId = notificationEventId(n);
      if (eventId) router.push({ pathname: '/etkinlik/[id]', params: { id: eventId } });
      return;
    }
    if (n.user) openPerson(n.user.id);
  }

  async function markAll() {
    setActionError('');
    try {
      await markNotificationsRead();
    } catch (e) {
      setActionError(errorToMessage(e, 'Bildirimler okundu yapılamadı. Tekrar dene.'));
    }
  }

  async function answer(n: AppNotification, accept: boolean) {
    if (!n.user) return;
    setActionError('');
    try {
      if (accept) await acceptRequest(n.user.id);
      else await rejectRequest(n.user.id);
      void markNotificationRead(n.id);
      setAnswered((a) => ({ ...a, [n.id]: accept ? 'accepted' : 'rejected' }));
    } catch (e) {
      setActionError(errorToMessage(e, 'İstek yanıtlanamadı. Tekrar dene.'));
    }
  }

  const visible = notifications.filter((n) => notificationText(n));
  const isPending = (n: AppNotification) => n.type === 'follow_request' && !!n.user && requests.some((r) => r.id === n.user!.id);
  const istekler = visible.filter((n) => n.type === 'follow_request');
  const davetler = visible.filter((n) => n.type === 'event_invite');
  const liste = sekme === 'istek' ? istekler : sekme === 'davet' ? davetler : visible;
  const sayfaSayisi = Math.max(1, Math.ceil(liste.length / SAYFA_SATIR));
  const sf = Math.min(sayfa, sayfaSayisi - 1);
  const gorunen = liste.slice(sf * SAYFA_SATIR, sf * SAYFA_SATIR + SAYFA_SATIR);
  // Odak kartı: bekleyen ilk takip isteği; yoksa okunmamış son davet.
  const istek = visible.find(isPending);
  const davet = istek ? undefined : davetler.find((n) => !n.read && notificationEventId(n));

  const odak = istek ? (
    <YeniKart odak testID={`bildirim-${istek.id}`}>
      <KartEtiketi sari>Takip isteği</KartEtiketi>
      <Pressable onPress={() => openNotification(istek)} accessibilityRole="button" accessibilityLabel={`${notificationText(istek)}. Profili aç`} style={styles.odakSatir}>
        <UyeAvatar person={istek.user!} size={48} />
        <View style={{ flex: 1 }}>
          <Text style={styles.odakBaslik} numberOfLines={2} maxFontSizeMultiplier={1.2}>
            {notificationText(istek)}
          </Text>
          <Text style={styles.zaman} numberOfLines={1}>
            {timeAgo(istek.created_at, now)}
          </Text>
        </View>
      </Pressable>
      <View style={styles.yarimlar}>
        <Dugme
          tur="ikinci"
          etiket="Reddet"
          yukseklik={48}
          onPress={() => answer(istek, false)}
          testID={`bildirim-reddet-${istek.id}`}
          accessibilityLabel={`${istek.user!.full_name}: reddet`}
          style={{ flex: 1 }}
        />
        <Dugme
          etiket="Kabul et"
          yukseklik={48}
          ikon={<Icon name="check" size={18} strokeWidth={2.6} color={Brand.black} />}
          onPress={() => answer(istek, true)}
          testID={`bildirim-kabul-${istek.id}`}
          accessibilityLabel={`${istek.user!.full_name}: kabul et`}
          style={{ flex: 1.4 }}
        />
      </View>
    </YeniKart>
  ) : davet ? (
    <YeniKart odak>
      <KartEtiketi sari>Davet</KartEtiketi>
      <View style={styles.odakSatir}>
        <UyeAvatar person={davet.user!} size={48} />
        <Text style={[styles.odakBaslik, { flex: 1 }]} numberOfLines={2} maxFontSizeMultiplier={1.2}>
          {notificationText(davet)}
        </Text>
      </View>
      <Dugme etiket="Etkinliği aç" yukseklik={48} onPress={() => openNotification(davet)} style={{ marginTop: Bosluk.b12 }} />
    </YeniKart>
  ) : null;

  return (
    <Screen
      sigdir
      header={<AppHeader />}
      footer={
        <View style={{ gap: Bosluk.b4 }}>
          {status.error ? null : odak}
          <SiteYazisi />
        </View>
      }>
      <SayfaBasligi alt={unread > 0 ? `${unread} yeni` : visible.length ? 'Hepsi okundu' : 'Takip istekleri, davetler ve yanıtlar'}>Bildirimler</SayfaBasligi>
      {status.error ? <LoadError message={status.error} onRetry={load} testID="bildirim-hata" /> : null}
      <ErrorText>{actionError}</ErrorText>
      {!visible.length && !status.error ? (
        <View style={styles.bos}>
          <Icon name="bell" size={56} color={Brand.textFaint} />
          <Text style={styles.bosBaslik}>{status.loaded ? 'Henüz bildirim yok.' : 'Yükleniyor…'}</Text>
          {status.loaded ? <Body style={styles.bosAlt}>Takip istekleri, davetler ve yanıtlar burada görünür.</Body> : null}
        </View>
      ) : null}
      {visible.length && !status.error ? (
        <>
          <View style={{ marginTop: Bosluk.b16 }}>
            <SegmentTabs
              testID="bildirim-sekmeler"
              variant="yeni"
              value={sekme}
              onChange={(k) => {
                setSekme(k);
                setSayfa(0);
              }}
              options={[
                { key: 'tumu', label: 'Tümü', count: visible.length, testID: 'bildirim-sekme-tumu' },
                { key: 'istek', label: 'İstekler', count: istekler.length, nokta: requests.length > 0, testID: 'bildirim-sekme-istek' },
                { key: 'davet', label: 'Davetler', count: davetler.length, testID: 'bildirim-sekme-davet' },
              ]}
            />
          </View>
          <View style={{ marginTop: Bosluk.b12 }}>
            {!gorunen.length ? (
              <Body>{sekme === 'istek' ? 'Takip isteği yok.' : 'Davet yok.'}</Body>
            ) : (
              <ListeKarti testID="bildirim-listesi">
                {gorunen.map((n) => {
                  const text = notificationText(n)!;
                  const isEvent = n.type.startsWith('event_');
                  const target = isEvent ? (notificationEventId(n) ? 'Etkinliği aç' : 'Etkinlik artık yok') : 'Profili aç';
                  const odakta = n === istek;
                  return (
                    <Pressable
                      key={n.id}
                      testID={odakta ? undefined : `bildirim-${n.id}`}
                      onPress={() => openNotification(n)}
                      accessibilityRole="button"
                      accessibilityLabel={`${!n.read ? 'Yeni. ' : ''}${text}. ${timeAgo(n.created_at, now)}. ${target}`}
                      style={({ pressed }) => [styles.satir, pressed && { backgroundColor: Brand.surfaceRaised }]}>
                      <View style={[styles.nokta, !n.read && { backgroundColor: Brand.yellow }]} />
                      <UyeAvatar person={n.user!} size={40} />
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.metin, !n.read && styles.metinYeni]} numberOfLines={2} maxFontSizeMultiplier={1.2}>
                          {text}
                        </Text>
                        {answered[n.id] ? (
                          <Text style={styles.zaman}>{answered[n.id] === 'accepted' ? 'Kabul ettin.' : 'Reddettin.'}</Text>
                        ) : isPending(n) && !odakta ? (
                          <Text style={[styles.zaman, { color: Brand.yellow }]}>Yanıt bekliyor · profili aç</Text>
                        ) : (
                          <Text style={styles.zaman}>{timeAgo(n.created_at, now)}</Text>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </ListeKarti>
            )}
            <Sayfalayici sayfa={sf} toplam={sayfaSayisi} onChange={setSayfa} testID="bildirim-sayfa" />
          </View>
          {unread > 0 ? (
            <Pressable testID="bildirim-hepsi-okundu" onPress={markAll} hitSlop={8} accessibilityRole="button" style={styles.markAll}>
              <Icon name="check" size={18} strokeWidth={2.6} color={Brand.yellow} />
              <Text style={styles.markAllText}>Tümü okundu</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, minHeight: 64, paddingVertical: Bosluk.b8, paddingRight: Bosluk.b14, paddingLeft: Bosluk.b6 },
  nokta: { width: 8, height: 8, borderRadius: Kose.k4, backgroundColor: 'transparent' },
  metin: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 19, color: Brand.textMuted },
  metinYeni: { fontFamily: BrandFonts.bodySemiBold, color: Brand.text },
  zaman: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: Bosluk.b2 },
  markAll: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, alignSelf: 'flex-end', minHeight: 44, paddingHorizontal: Bosluk.b4 },
  markAllText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.yellow },
  odakSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  odakBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, lineHeight: 21, color: Brand.text },
  yarimlar: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b14 },
  bos: { alignItems: 'center', gap: Bosluk.b8, marginTop: Bosluk.b48 },
  bosBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text, marginTop: Bosluk.b8 },
  bosAlt: { textAlign: 'center', fontSize: Yazi.metin },
});
