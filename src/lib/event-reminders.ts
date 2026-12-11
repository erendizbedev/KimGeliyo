import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';

/**
 * Etkinlik saati gelince organizatöre giden yerel bildirim (sunucu yok, telefonda zamanlanır).
 * Arayüz ayrı tutuldu: testlerde sahte, uygulamada expo-notifications kullanılır.
 */
export interface EventReminders {
  /** Etkinlik başlangıcına bildirim kurar (geçmişteyse kurmaz). Aynı etkinlik için eskisini değiştirir. */
  scheduleStart(ev: Pick<KimGeliyoEvent, 'id' | 'title' | 'startsAt'>): Promise<void>;
  /** Etkinliğin bildirimini kaldırır (silinince ya da kapanınca). */
  cancel(eventId: string): Promise<void>;
}

export const reminderId = (eventId: string) => `etkinlik-basladi-${eventId}`;

/** Etkinlik bildiriminin "kim, kim" sesi (assets/sounds/kim_kim_2.wav, app.json'da expo-notifications "sounds"). */
export const REMINDER_SOUND = 'kim_kim_2.wav';

/**
 * Android bildirim kanalı. Android kanal oluşturulduktan sonra sesini değiştirmeye izin vermez;
 * bu yüzden ses değişince kanal kimliği de değişir, eski kanal silinir.
 */
export const REMINDER_CHANNEL = 'etkinlik-kimkim-2';
export const OLD_REMINDER_CHANNELS = ['etkinlik', 'etkinlik-kimkim'] as const;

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
};
