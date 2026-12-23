import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';

/**
 * Etkinlik saati gelince organizatöre giden hatırlatma: telefonun bildirim sistemine kurulur (push değil). Etkinlik verisi sunucuda; burada yalnızca zamanlanmış bildirim durur.
 * Arayüz ayrı tutuldu: testlerde sahte, uygulamada expo-notifications kullanılır.
 */
export interface EventReminders {
  /** Etkinlik başlangıcına bildirim kurar (geçmişteyse kurmaz). Aynı etkinlik için eskisini değiştirir. */
  scheduleStart(ev: Pick<KimGeliyoEvent, 'id' | 'title' | 'startsAt'>): Promise<void>;
  /** Eski sürümün kurduğu hatırlatmaları yeni ses kanallarına taşır (güncellemeden sonra bir kez iş yapar). */
  eskileriTasi(events: readonly Pick<KimGeliyoEvent, 'id' | 'title' | 'startsAt'>[]): Promise<void>;
  /** Etkinliğin bildirimini kaldırır (silinince ya da kapanınca). */
  cancel(eventId: string): Promise<void>;
  /** Uygulamanın kurduğu bütün etkinlik hatırlatmalarını kaldırır (çıkışta: eski hesabın başlıkları telefonda kalmasın). */
  cancelAll(): Promise<void>;
}

export const reminderId = (eventId: string) => `etkinlik-basladi-${eventId}`;

/** "Etkinlik başladı" bildiriminin sesi: kapı tıklaması ve Fambo'nun kendi sesiyle "Kim, kim geliyor?" (708). */
export const REMINDER_SOUND = 'kim_geliyor.wav';

/**
 * Android bildirim kanalı. Android kanal oluşturulduktan sonra sesini değiştirmeye izin vermez;
 * bu yüzden ses değişince kanal kimliği de değişir, eski kanal silinir.
 */
export const REMINDER_CHANNEL = 'etkinlik-basladi-v5';
export const OLD_REMINDER_CHANNELS = ['etkinlik', 'etkinlik-kimkim', 'hatirlatma-v2-1-gun', 'hatirlatma-v2-1-saat', 'hatirlatma-v2-yaklasti', 'hatirlatma-v3-1-gun', 'hatirlatma-v3-1-saat', 'hatirlatma-v3-yaklasti', 'etkinlik-kimkim-2', 'hatirlatma-v4-1-gun', 'hatirlatma-v4-1-saat', 'hatirlatma-v4-yaklasti', 'hatirlatma-v5-1-gun', 'hatirlatma-v5-1-saat', 'hatirlatma-v5-yaklasti'] as const;

/**
 * Zamanlanmış hatırlatma türleri ve sesleri (docs/ses/marka-v6/README.md).
 * Android kanal sesi sonradan değişmediği için her türün kendi, sürüm ekli kanalı var ('-v6-'); ses değişirse sürüm artar.
 * Dosyalar assets/sounds/ altında, app.json'da expo-notifications "sounds" listesinde.
 */
export type ReminderKind = 'start' | 'day' | 'hour' | 'soon';

export type ReminderProfile = {
  /** Bildirim kimliği öneki (etkinlik kimliği eklenir). */
  idPrefix: string;
  channel: string;
  sound: string;
  /** Kanal titreşimi (bekle, titre, bekle, titre… ms); null = titreşimsiz. */
  titresim: number[] | null;
  /** Başlangıçtan ne kadar önce (ms). */
  offsetMs: number;
};

/** 1 gün, 1 saat ve 10 dakika kala aynı bildirim sesi: "Kim? Kim!" ve geliş notası. */
const HATIRLATMA_SESI = 'hatirlatma.wav';

export const REMINDER_PROFILES: Readonly<Record<ReminderKind, ReminderProfile>> = {
  start: { idPrefix: 'etkinlik-basladi-', channel: REMINDER_CHANNEL, sound: REMINDER_SOUND, titresim: [0, 120, 180, 220], offsetMs: 0 },
  day: { idPrefix: 'etkinlik-1-gun-', channel: 'hatirlatma-v6-1-gun', sound: HATIRLATMA_SESI, titresim: null, offsetMs: 24 * 3_600_000 },
  hour: { idPrefix: 'etkinlik-1-saat-', channel: 'hatirlatma-v6-1-saat', sound: HATIRLATMA_SESI, titresim: [0, 150], offsetMs: 3_600_000 },
  soon: { idPrefix: 'etkinlik-yaklasti-', channel: 'hatirlatma-v6-yaklasti', sound: HATIRLATMA_SESI, titresim: [0, 150], offsetMs: 10 * 60_000 },
};

export const REMINDER_KINDS = Object.keys(REMINDER_PROFILES) as ReminderKind[];

/** Ön hatırlatmanın kimliği (başladı bildirimi için reminderId). */
export const reminderIdFor = (kind: ReminderKind, eventId: string) => `${REMINDER_PROFILES[kind].idPrefix}${eventId}`;

/** Bu bildirim kimliği uygulamanın kurduğu bir etkinlik hatırlatması mı? */
export const isReminderId = (identifier: string) =>
  REMINDER_KINDS.some((kind) => identifier.startsWith(REMINDER_PROFILES[kind].idPrefix));

/** Hatırlatması telefonda kurulu olmayan etkinlikler (çıkışta hepsi silinir, yeniden girişte kurulmaları gerekir). */
export function hatirlatmasiEksikler<E extends { id: string }>(events: readonly E[], zamanlanmis: readonly { identifier: string }[]): E[] {
  const kurulu = new Set(zamanlanmis.map((n) => n.identifier));
  return events.filter((e) => !kurulu.has(reminderIdFor('start', e.id)));
}

/** Zamanlanmış bildirimler içinde eski (silinen) kanala bağlı hatırlatma var mı? */
export function eskiKanalliVarMi(zamanlanmis: readonly { identifier: string; trigger: unknown }[]): boolean {
  return zamanlanmis.some((n) => {
    const kanal = (n.trigger as { channelId?: unknown } | null)?.channelId;
    return isReminderId(n.identifier) && typeof kanal === 'string' && (OLD_REMINDER_CHANNELS as readonly string[]).includes(kanal);
  });
}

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
  eskileriTasi: async () => {},
  cancel: async () => {},
  cancelAll: async () => {},
};
