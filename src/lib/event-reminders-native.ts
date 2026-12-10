import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import {
  OLD_REMINDER_CHANNELS,
  REMINDER_CHANNEL as CHANNEL,
  REMINDER_SOUND,
  reminderId,
  startReminderContent,
  type EventReminders,
} from '@/lib/event-reminders';

let ready: Promise<boolean> | null = null;

/** İzin ve Android kanalı bir kez hazırlanır. İzin verilmezse bildirim kurulmaz, uygulama çalışmaya devam eder. */
function prepare(): Promise<boolean> {
  ready ??= (async () => {
    if (Platform.OS === 'android') {
      for (const old of OLD_REMINDER_CHANNELS) {
        await Notifications.deleteNotificationChannelAsync(old).catch(() => {});
      }
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Etkinlik hatırlatmaları',
        sound: REMINDER_SOUND,
        // eslint-disable-next-line import/namespace -- dışa aktarılıyor (export *), eslint çözemiyor; tsc denetliyor
        importance: Notifications.AndroidImportance.HIGH,
        lightColor: '#F2B705',
      });
    }
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  })().catch(() => {
    ready = null;
    return false;
  });
  return ready;
}

/** Uygulama açıkken de bildirimi göster. */
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export const nativeReminders: EventReminders = {
  async scheduleStart(ev) {
    const at = Date.parse(ev.startsAt);
    if (!(at > Date.now()) || !(await prepare())) return;
    const identifier = reminderId(ev.id);
    await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: startReminderContent(ev),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  },
  async cancel(eventId) {
    await Notifications.cancelScheduledNotificationAsync(reminderId(eventId)).catch(() => {});
  },
};
