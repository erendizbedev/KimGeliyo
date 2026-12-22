import { clearLastNotificationResponse, useLastNotificationResponse, type Notification } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { eventIdFromData } from '@/lib/event-reminders';

/** Bildirimin verisi: yerel hatırlatmada content.data, sunucudan (FCM) gelende remoteMessage.data. */
function dataOf(n: Notification): Record<string, unknown> {
  const out: Record<string, unknown> = { ...(n.request.content.data ?? {}) };
  const remote = (n.request.trigger as { remoteMessage?: { data?: Record<string, unknown> } } | null)?.remoteMessage?.data;
  if (remote) Object.assign(out, remote);
  return out;
}

/**
 * Bildirime dokununca ilgili sayfayı açar: etkinlik bildirimi (hatırlatma, tepki) etkinliği,
 * takip isteği / kabul bildirimi Bildirimler sayfasını.
 */
export function NotificationOpener() {
  const res = useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!res) return;
    const key = res.notification.request.identifier + res.notification.date;
    if (handled.current === key) return;
    handled.current = key;
    // İşlenen dokunuş silinir: çıkıp girince ya da görünüm ayarı değişince aynı sayfa yeniden açılmaz.
    try {
      clearLastNotificationResponse();
    } catch {
      // Desteklenmiyorsa yukarıdaki kontrol yeter.
    }
    const data = dataOf(res.notification);
    const id = eventIdFromData(data);
    if (id) router.push({ pathname: '/etkinlik/[id]', params: { id } });
    else if (data.open === 'bildirimler') router.push('/bildirimler');
  }, [res]);
  return null;
}
