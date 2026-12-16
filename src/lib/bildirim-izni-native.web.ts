import type { BildirimIzni } from '@/lib/bildirim-izni';

/** Web'de telefon bildirimi yok: kart hiç görünmez. */
export async function bildirimIzniDurumu(): Promise<BildirimIzni | null> {
  return null;
}
export async function bildirimIzniIste(_events?: readonly unknown[]): Promise<boolean> {
  return false;
}
export async function bildirimKartiKapatildiMi(): Promise<boolean> {
  return true;
}
export async function bildirimKartiniKapat(): Promise<void> {}
