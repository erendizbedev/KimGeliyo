import { useLastNotificationResponse } from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { eventIdFromData } from '@/lib/event-reminders';

/** "Etkinlik başladı" bildirimine dokununca etkinlik sayfasını açar. */
export function NotificationOpener() {
  const res = useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!res) return;
    const key = res.notification.request.identifier + res.notification.date;
    if (handled.current === key) return;
    handled.current = key;
    const id = eventIdFromData(res.notification.request.content.data);
    if (id) router.push({ pathname: '/etkinlik/[id]', params: { id } });
  }, [res]);
  return null;
}
