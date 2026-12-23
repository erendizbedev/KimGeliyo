import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import {
  cancelAllReminders,
  eskiKanalliVarMi,
  hatirlatmasiEksikler,
  OLD_REMINDER_CHANNELS,
  preReminderContent,
  REMINDER_KINDS,
  REMINDER_PROFILES,
  reminderIdFor,
  startReminderContent,
  type EventReminders,
} from '@/lib/event-reminders';

let ready: Promise<boolean> | null = null;

/** Android kanalı hazırlanır, izne bakılır. İzin yoksa bildirim kurulmaz, uygulama çalışmaya devam eder. */
function prepare(): Promise<boolean> {
  ready ??= (async () => {
    if (Platform.OS === 'android') {
      for (const old of OLD_REMINDER_CHANNELS) {
        await Notifications.deleteNotificationChannelAsync(old).catch(() => {});
      }
      // Her ses ayrı kanal: Android kanal sesini sonradan değiştirmez.
      for (const kind of REMINDER_KINDS) {
        const p = REMINDER_PROFILES[kind];
        await Notifications.setNotificationChannelAsync(p.channel, {
          name: kind === 'start' ? 'Etkinlik hatırlatmaları' : `Etkinlik hatırlatmaları (${{ day: '1 gün kala', hour: '1 saat kala', soon: 'başlamak üzere' }[kind]})`,
          sound: p.sound,
          // eslint-disable-next-line import/namespace -- dışa aktarılıyor (export *), eslint çözemiyor; tsc denetliyor
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: p.titresim,
          enableVibrate: !!p.titresim,
          lightColor: '#E8B64C',
        });
      }
    }
    // İzin burada istenmez, yalnızca bakılır (izin ana sayfadaki kartla istenir).
    const granted = (await Notifications.getPermissionsAsync()).granted;
    // İzin yoksa sonuç saklanmaz: kartla izin verilince bir sonraki çağrıda tekrar bakılır.
    if (!granted) ready = null;
    return granted;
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
    // Başladı bildirimi her zaman; 1 gün / 1 saat / yaklaştı yalnızca zamanı henüz geçmediyse.
    await Promise.all(REMINDER_KINDS.map((kind) => scheduleOne(kind, ev, at)));
  },
  async eskileriTasi(events) {
    if (Platform.OS !== 'android') return;
    const zamanlanmis = await Notifications.getAllScheduledNotificationsAsync();
    // Eski kanallı varsa hepsi, yoksa yalnız eksikler. Aynı kimlikle kurulur: eskisinin yerine geçer, kopya olmaz.
    const kurulacak = eskiKanalliVarMi(zamanlanmis) ? events : hatirlatmasiEksikler(events, zamanlanmis);
    await Promise.all(kurulacak.map((ev) => nativeReminders.scheduleStart(ev).catch(() => {})));
  },
  async cancel(eventId) {
    await Promise.all(
      REMINDER_KINDS.map((kind) => Notifications.cancelScheduledNotificationAsync(reminderIdFor(kind, eventId)).catch(() => {})),
    );
  },
  async cancelAll() {
    await cancelAllReminders({
      getAllScheduledNotificationsAsync: () => Notifications.getAllScheduledNotificationsAsync(),
      cancelScheduledNotificationAsync: (id) => Notifications.cancelScheduledNotificationAsync(id),
    });
  },
};

async function scheduleOne(kind: (typeof REMINDER_KINDS)[number], ev: Parameters<EventReminders['scheduleStart']>[0], startAt: number) {
  const p = REMINDER_PROFILES[kind];
  const date = startAt - p.offsetMs;
  if (!(date > Date.now())) return;
  const identifier = reminderIdFor(kind, ev.id);
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: kind === 'start' ? startReminderContent(ev) : preReminderContent(kind, ev),
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: p.channel },
  });
}
