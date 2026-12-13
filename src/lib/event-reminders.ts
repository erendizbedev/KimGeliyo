import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';

/**
 * Etkinlik saati gelince organizatöre giden hatırlatma: telefonun bildirim sistemine kurulur (push değil). Etkinlik verisi sunucuda; burada yalnızca zamanlanmış bildirim durur.
 * Arayüz ayrı tutuldu: testlerde sahte, uygulamada expo-notifications kullanılır.
 */
export interface EventReminders {
  /** Etkinlik başlangıcına bildirim kurar (geçmişteyse kurmaz). Aynı etkinlik için eskisini değiştirir. */
  scheduleStart(ev: Pick<KimGeliyoEvent, 'id' | 'title' | 'startsAt'>): Promise<void>;
  /** Etkinliğin bildirimini kaldırır (silinince ya da kapanınca). */
  cancel(eventId: string): Promise<void>;
  /** Uygulamanın kurduğu bütün etkinlik hatırlatmalarını kaldırır (çıkışta: eski hesabın başlıkları telefonda kalmasın). */
  cancelAll(): Promise<void>;
}

export const reminderId = (eventId: string) => `etkinlik-basladi-${eventId}`;

/** Etkinlik bildiriminin "kim, kim" sesi (assets/sounds/kim_kim_2.wav, app.json'da expo-notifications "sounds"). */
export const REMINDER_SOUND = 'kim_kim_2.wav';

/**
 * Android bildirim kanalı. Android kanal oluşturulduktan sonra sesini değiştirmeye izin vermez;
 * bu yüzden ses değişince kanal kimliği de değişir, eski kanal silinir.
 */
export const REMINDER_CHANNEL = 'etkinlik-kimkim-2';
export const OLD_REMINDER_CHANNELS = ['etkinlik', 'etkinlik-kimkim', 'hatirlatma-v2-1-gun', 'hatirlatma-v2-1-saat', 'hatirlatma-v2-yaklasti', 'hatirlatma-v3-1-gun', 'hatirlatma-v3-1-saat', 'hatirlatma-v3-yaklasti'] as const;

/**
 * Zamanlanmış hatırlatma türleri ve sesleri (docs/ses/ses-sistemi-v2/README.md).
 * Android kanal sesi sonradan değişmediği için her sesin kendi, sürüm ekli kanalı var ('-v4-'); ses değişirse sürüm artar.
 * Dosyalar assets/sounds/ altında, app.json'da expo-notifications "sounds" listesinde.
 */
export type ReminderKind = 'start' | 'day' | 'hour' | 'soon';

export type ReminderProfile = {
  /** Bildirim kimliği öneki (etkinlik kimliği eklenir). */
  idPrefix: string;
  channel: string;
  sound: string;
  /** Başlangıçtan ne kadar önce (ms). */
  offsetMs: number;
};

export const REMINDER_PROFILES: Readonly<Record<ReminderKind, ReminderProfile>> = {
  start: { idPrefix: 'etkinlik-basladi-', channel: REMINDER_CHANNEL, sound: REMINDER_SOUND, offsetMs: 0 },
  day: { idPrefix: 'etkinlik-1-gun-', channel: 'hatirlatma-v4-1-gun', sound: 'hatirlat_1_gun.wav', offsetMs: 24 * 3_600_000 },
  hour: { idPrefix: 'etkinlik-1-saat-', channel: 'hatirlatma-v4-1-saat', sound: 'hatirlat_1_saat.wav', offsetMs: 3_600_000 },
  soon: { idPrefix: 'etkinlik-yaklasti-', channel: 'hatirlatma-v4-yaklasti', sound: 'hatirlat_yaklasti.wav', offsetMs: 10 * 60_000 },
};

export const REMINDER_KINDS = Object.keys(REMINDER_PROFILES) as ReminderKind[];

/** Ön hatırlatmanın kimliği (başladı bildirimi için reminderId). */
export const reminderIdFor = (kind: ReminderKind, eventId: string) => `${REMINDER_PROFILES[kind].idPrefix}${eventId}`;

/** Bu bildirim kimliği uygulamanın kurduğu bir etkinlik hatırlatması mı? */
export const isReminderId = (identifier: string) =>
  REMINDER_KINDS.some((kind) => identifier.startsWith(REMINDER_PROFILES[kind].idPrefix));

/** expo-notifications'ın cancelAll için kullanılan kısmı (testte sahte). */
export type ScheduledNotificationsApi = {
  getAllScheduledNotificationsAsync(): Promise<readonly { identifier: string }[]>;
  cancelScheduledNotificationAsync(identifier: string): Promise<void>;
};

/** Zamanlanmış bildirimlerden yalnızca etkinlik hatırlatmalarını kaldırır; biri kalkmazsa diğerleri yine kalkar. */
export async function cancelAllReminders(api: ScheduledNotificationsApi): Promise<void> {
  const all = await api.getAllScheduledNotificationsAsync();
  await Promise.all(
    all.filter((n) => isReminderId(n.identifier)).map((n) => api.cancelScheduledNotificationAsync(n.identifier).catch(() => {})),
  );
}

/** Başlangıçtan önce gelen hatırlatmaların metni. */
export function preReminderContent(kind: Exclude<ReminderKind, 'start'>, ev: Pick<KimGeliyoEvent, 'id' | 'title'>) {
  const body = { day: 'Etkinliğe 1 gün kaldı.', hour: 'Etkinliğe 1 saat kaldı.', soon: 'Başlamak üzere: 10 dakika kaldı.' }[kind];
  return { title: `"${ev.title}"`, body, sound: REMINDER_PROFILES[kind].sound, data: { eventId: ev.id } };
}

/** Bildirim metni. */
export function startReminderContent(ev: Pick<KimGeliyoEvent, 'id' | 'title'>) {
  return {
    title: `"${ev.title}" başladı`,
    body: 'Kim geldi? Gelmeyenleri işaretle ve etkinliği kapat.',
    sound: REMINDER_SOUND,
    data: { eventId: ev.id },
  };
}

/** Bildirimden açılacak etkinlik kimliği (bildirim verisi bozuksa null). */
export function eventIdFromData(data: unknown): string | null {
  if (data && typeof data === 'object' && 'eventId' in data) {
    const v = (data as { eventId: unknown }).eventId;
    return typeof v === 'string' && v ? v : null;
  }
  return null;
}

/** Hiçbir şey yapmayan (web, test). */
export const noopReminders: EventReminders = {
  scheduleStart: async () => {},
  cancel: async () => {},
  cancelAll: async () => {},
};
