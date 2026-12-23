import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { accountService } from '@/lib/kimgeliyo-backend';

/**
 * Telefon bildirimi (push): takip isteği, kabul ve etkinlik tepkisi sunucudan FCM ile gelir
 * (api/API.md "Telefon bildirimi"). Anahtar girişten sonra sunucuya kaydedilir, çıkışta silinir.
 * google-services.json yoksa (Firebase kurulmamış) anahtar alınamaz; uygulama sessizce devam eder.
 */

/**
 * Sunucudan gelen bildirimlerin Android kanalı. Anahtarla birlikte sunucuya da yollanır: sunucu her telefona kendi kanalıyla
 * gönderir (eski uygulama 'sosyal-v1' ile sürer). Sunucu henüz güncellenmediyse 'sosyal-v1' ister; o kanal bu sürümde olmadığı
 * için Firebase app.json'daki `defaultChannel`ı (bununla aynı) kullanır.
 */
export const PUSH_CHANNEL = 'sosyal-v3';
const ESKI_PUSH_KANALLARI = ['sosyal-v1', 'sosyal-v2'] as const;
/** "Kim? Kim!" ve geliş notası (marka seti v6, 1). */
export const PUSH_SOUND = 'yeni_bildirim.wav';

let current: string | null = null;
let listener: { remove(): void } | null = null;

async function ensureReady(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  for (const eski of ESKI_PUSH_KANALLARI) await Notifications.deleteNotificationChannelAsync(eski).catch(() => {});
  await Notifications.setNotificationChannelAsync(PUSH_CHANNEL, {
    name: 'Arkadaşlık ve tepkiler',
    sound: PUSH_SOUND,
    // eslint-disable-next-line import/namespace -- dışa aktarılıyor (export *), eslint çözemiyor; tsc denetliyor
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 120],
    enableVibrate: true,
    lightColor: '#E8B64C',
  });
  // Burada izin istenmez, yalnızca bakılır: izin ilk etkinlikten sonra ana sayfadaki kartla istenir (bildirim-izni-native.ts).
  return (await Notifications.getPermissionsAsync()).granted;
}

async function send(token: string) {
  current = token;
  await accountService.savePushToken(token, Platform.OS, PUSH_CHANNEL);
}

/** Girişten sonra ve bildirim izni verilince çağrılır; hata olursa (izin yok, Firebase yok, bağlantı yok) sessizce geçer. */
export async function registerPush(): Promise<void> {
  try {
    if (!(await ensureReady())) return;
    const { data } = await Notifications.getDevicePushTokenAsync();
    if (typeof data !== 'string' || !data) return;
    await send(data);
    listener ??= Notifications.addPushTokenListener((t) => {
      if (typeof t.data === 'string' && t.data) void send(t.data).catch(() => {});
    });
  } catch {
    // Push olmadan da uygulama içi bildirimler çalışır.
  }
}

/** Çıkıştan önce (oturum hâlâ açıkken) çağrılır; en fazla 3 sn bekler. */
export async function unregisterPush(): Promise<void> {
  listener?.remove();
  listener = null;
  const token = current;
  current = null;
  if (!token) return;
  await Promise.race([
    accountService.deletePushToken(token).catch(() => {}),
    new Promise<void>((r) => setTimeout(r, 3000)),
  ]);
}
