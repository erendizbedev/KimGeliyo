import * as Notifications from 'expo-notifications';

import { deviceStore } from '@/lib/auth-backend';
import { hatirlatmasiKurulacaklar, type BildirimIzni } from '@/lib/bildirim-izni';
import { nativeReminders } from '@/lib/event-reminders-native';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { registerPush } from '@/lib/push-native';
import { BILDIRIM_KARTI_KEY } from '@/lib/session-store';

/** Şu anki izin (istemeden bakar); okunamazsa null. */
export async function bildirimIzniDurumu(): Promise<BildirimIzni | null> {
  try {
    const p = await Notifications.getPermissionsAsync();
    return { granted: p.granted, canAskAgain: p.canAskAgain };
  } catch {
    return null;
  }
}

/**
 * Bildirim iznini ister (yalnızca yeniden sorulabiliyorsa). İzin verilirse telefon bildirimi
 * anahtarı sunucuya kaydedilir ve oluşturduğum yaklaşan etkinliklerin hatırlatmaları kurulur.
 * İzin verildiyse true; hata olursa sessizce false.
 */
export async function bildirimIzniIste(events: readonly KimGeliyoEvent[]): Promise<boolean> {
  try {
    const cur = await Notifications.getPermissionsAsync();
    let granted = cur.granted;
    if (!granted && cur.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return false;
    await registerPush();
    await Promise.all(hatirlatmasiKurulacaklar(events, Date.now()).map((ev) => nativeReminders.scheduleStart(ev).catch(() => {})));
    return true;
  } catch {
    return false;
  }
}

/** Kart daha önce kapatıldı mı ("Şimdi değil" ya da "Bildirimleri aç"). Okunamazsa kapalı sayılır. */
export async function bildirimKartiKapatildiMi(): Promise<boolean> {
  try {
    return (await deviceStore.getItem(BILDIRIM_KARTI_KEY)) === '1';
  } catch {
    return true;
  }
}

export async function bildirimKartiniKapat(): Promise<void> {
  await deviceStore.setItem(BILDIRIM_KARTI_KEY, '1').catch(() => {});
}
