import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';

/**
 * Bildirim izni artık girişte istenmez: kullanıcı ilk etkinliğini oluşturduktan sonra ana sayfada
 * kısa bir kartla istenir (tasarım: tasarim/yetenek-onerileri/32-bildirim-izni.png). Saf yardımcılar.
 */

/** Telefonun bildirim izni (expo-notifications getPermissionsAsync'in gerekli kısmı). */
export type BildirimIzni = { granted: boolean; canAskAgain: boolean };

/**
 * Kart görünsün mü: kendi oluşturduğum en az bir etkinlik var, izin verilmemiş ama yeniden
 * sorulabiliyor ve kart kapatılmamış. İzin ya da kapatılma bilgisi henüz okunmadıysa (null) görünmez.
 */
export function bildirimKartiGorunsunMu(p: {
  izin: BildirimIzni | null;
  kapatildi: boolean | null;
  events: readonly Pick<KimGeliyoEvent, 'myRole'>[];
}): boolean {
  if (p.kapatildi !== false || !p.izin) return false;
  if (p.izin.granted || !p.izin.canAskAgain) return false;
  return p.events.some((e) => e.myRole === 'owner');
}

/** İzin verilince hatırlatması kurulacak etkinlikler: benim oluşturduğum, kapanmamış, henüz başlamamış. */
export function hatirlatmasiKurulacaklar<E extends Pick<KimGeliyoEvent, 'myRole' | 'startsAt' | 'closedAt'>>(
  events: readonly E[],
  now: number,
): E[] {
  return events.filter((e) => e.myRole === 'owner' && !e.closedAt && Date.parse(e.startsAt) > now);
}
