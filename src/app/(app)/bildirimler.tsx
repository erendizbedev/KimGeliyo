import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorText } from '@/components/auth-ui';
import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { openPerson } from '@/components/kimgeliyo/person';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { KucukButon, UyeAvatar } from '@/components/takip/uye-ui';
import { SayfaBasligi } from '@/components/kimgeliyo/sayfa-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { notificationEventId, notificationText, timeAgo, type AppNotification } from '@/lib/people-service';
import { Bosluk, Kose } from '@/constants/olcu';

/**
 * Bildirimler (ana ekrandaki zil), sunucudan: takip istekleri ve kabulleri, etkinlik davetleri,
 * yanıtlar, iptal, kapanış ve yorumlar. Bekleyen istek burada da Kabul et / Reddet ile yanıtlanır.
 * Dokunulan bildirim okunmuş sayılır; etkinlik bildirimi etkinliği açar (silindiyse bir şey açmaz).
 * Kişisel mesaj yoktur. Bildirimler yalnızca uygulama içindedir (push yok).
 */
export default function NotificationsScreen() {
  const { notifications, unread, requests, refreshNotifications, markNotificationsRead, markNotificationRead, acceptRequest, rejectRequest } =
    useFollow();
  const [status, setStatus] = useState<{ loaded: boolean; error: string }>({ loaded: false, error: '' });
  const [actionError, setActionError] = useState('');
  const [answered, setAnswered] = useState<Record<string, 'accepted' | 'rejected'>>({});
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

  return (
    <Screen header={<AppHeader />}>
      <SayfaBasligi>Bildirimler</SayfaBasligi>
      {status.error ? <LoadError message={status.error} onRetry={load} testID="bildirim-hata" /> : null}
      <ErrorText>{actionError}</ErrorText>
      {!visible.length && !status.error ? (
        <Body style={{ marginTop: Bosluk.b10 }}>
          {status.loaded ? 'Henüz bildirim yok. Takip istekleri, davetler, yanıtlar ve yorumlar burada görünür.' : 'Yükleniyor…'}
        </Body>
      ) : null}
      {unread > 0 && !status.error ? (
        <Pressable testID="bildirim-hepsi-okundu" onPress={markAll} hitSlop={8} accessibilityRole="button" style={styles.markAll}>
          <Text style={styles.markAllText}>Tümünü okundu say</Text>
        </Pressable>
      ) : null}
      {status.error ? null : visible.map((n) => {
        const user = n.user!;
        const pending = n.type === 'follow_request' && requests.some((r) => r.id === user.id);
        const text = notificationText(n)!;
        const isEvent = n.type.startsWith('event_');
        const target = isEvent ? (notificationEventId(n) ? 'Etkinliği aç' : 'Etkinlik artık yok') : 'Profili aç';
        return (
          <View key={n.id} style={[styles.row, !n.read && styles.unread]} testID={`bildirim-${n.id}`}>
            <Pressable
              onPress={() => openNotification(n)}
              accessibilityRole="button"
              accessibilityLabel={`${!n.read ? 'Yeni. ' : ''}${text}. ${timeAgo(n.created_at, now)}. ${target}`}
              style={({ pressed }) => [styles.main, pressed && { opacity: 0.7 }]}>
              <UyeAvatar person={user} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={styles.text}>
                  {!n.read ? <Text style={{ color: Brand.yellow }}>● </Text> : null}
                  {text}
                </Text>
                <Text style={styles.time}>{timeAgo(n.created_at, now)}</Text>
              </View>
            </Pressable>
            {pending ? (
              <View style={styles.actions}>
                <KucukButon primary label="Kabul et" onPress={() => answer(n, true)} testID={`bildirim-kabul-${n.id}`} a11y={`${user.full_name}: kabul et`} />
                <KucukButon label="Reddet" onPress={() => answer(n, false)} testID={`bildirim-reddet-${n.id}`} a11y={`${user.full_name}: reddet`} />
              </View>
            ) : answered[n.id] ? (
              <Text style={[styles.time, { paddingLeft: Bosluk.b56 }]}>{answered[n.id] === 'accepted' ? 'Kabul ettin.' : 'Reddettin.'}</Text>
            ) : null}
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { gap: Bosluk.b10, paddingVertical: Bosluk.b12, paddingHorizontal: Bosluk.b8, borderBottomWidth: 1, borderBottomColor: Brand.line, borderRadius: Kose.k12 },
  unread: { backgroundColor: Brand.yellowSoft },
  main: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  text: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.text },
  time: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: Bosluk.b2 },
  actions: { flexDirection: 'row', gap: Bosluk.b8, paddingLeft: Bosluk.b56 },
  markAll: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: Bosluk.b8 },
  markAllText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.yellow },
});
