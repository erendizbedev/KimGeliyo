import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorText } from '@/components/auth-ui';
import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { openPerson } from '@/components/kimgeliyo/person';
import { KucukButon, UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { useNow } from '@/hooks/use-now';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { notificationText, timeAgo, type AppNotification } from '@/lib/people-service';

/**
 * Bildirimler (ana ekrandaki zil): takip istekleri ve kabul edilen isteklerin.
 * Bekleyen istek burada da Kabul et / Reddet ile yanıtlanır. Liste açılınca hepsi okunmuş sayılır.
 * Kişisel mesaj yoktur; yalnızca takip bildirimleri gelir.
 */
export default function NotificationsScreen() {
  const { notifications, requests, refreshNotifications, markNotificationsRead, acceptRequest, rejectRequest } = useFollow();
  const [status, setStatus] = useState<{ loaded: boolean; error: string }>({ loaded: false, error: '' });
  const [actionError, setActionError] = useState('');
  const [answered, setAnswered] = useState<Record<string, 'accepted' | 'rejected'>>({});
  const now = useNow(60_000);

  // Ekran açılınca (ve her dönüşte) tazelenir, sonra hepsi okunmuş işaretlenir.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const error = await refreshNotifications();
        if (!alive) return;
        setStatus({ loaded: true, error });
        if (!error) await markNotificationsRead().catch(() => undefined);
      })();
      return () => {
        alive = false;
      };
    }, [refreshNotifications, markNotificationsRead]),
  );

  async function answer(n: AppNotification, accept: boolean) {
    if (!n.user) return;
    setActionError('');
    try {
      if (accept) await acceptRequest(n.user.id);
      else await rejectRequest(n.user.id);
      setAnswered((a) => ({ ...a, [n.id]: accept ? 'accepted' : 'rejected' }));
    } catch (e) {
      setActionError(errorToMessage(e, 'İstek yanıtlanamadı. Tekrar dene.'));
    }
  }

  const visible = notifications.filter((n) => notificationText(n));

  return (
    <Screen header={<AppHeader title="Bildirimler" />}>
      <ErrorText>{status.error}</ErrorText>
      <ErrorText>{actionError}</ErrorText>
      {!visible.length && !status.error ? (
        <Body style={{ marginTop: 10 }}>
          {status.loaded ? 'Henüz bildirim yok. Biri seni takip etmek istediğinde burada görürsün.' : 'Yükleniyor…'}
        </Body>
      ) : null}
      {visible.map((n) => {
        const user = n.user!;
        const pending = n.type === 'follow_request' && requests.some((r) => r.id === user.id);
        const text = notificationText(n)!;
        return (
          <View key={n.id} style={[styles.row, !n.read && styles.unread]} testID={`bildirim-${n.id}`}>
            <Pressable
              onPress={() => openPerson(user.id)}
              accessibilityRole="button"
              accessibilityLabel={`${text}. ${timeAgo(n.created_at, now)}. Profili aç`}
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
              <Text style={[styles.time, { paddingLeft: 56 }]}>{answered[n.id] === 'accepted' ? 'Kabul ettin.' : 'Reddettin.'}</Text>
            ) : null}
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { gap: 10, paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: Brand.line, borderRadius: 12 },
  unread: { backgroundColor: Brand.yellowSoft },
  main: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { fontFamily: BrandFonts.bodyMedium, fontSize: 15, lineHeight: 21, color: Brand.text },
  time: { fontFamily: BrandFonts.body, fontSize: 12, color: Brand.textMuted, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 8, paddingLeft: 56 },
});
