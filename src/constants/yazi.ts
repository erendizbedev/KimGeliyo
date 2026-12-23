/**
 * Yazı boyu ölçeği (onaylanan "Bricolage Grotesque + Inter" tasarımı, docs/tasarim/yazi-bricolage/).
 * Değerler tasarımdaki ölçüdür; ARAYUZ_OLCEGI (src/constants/olcek.ts) bunları ayrıca küçültür.
 * Başlıklar Bricolage Grotesque (500), logo ve büyük sayılar Bricolage Grotesque (600), metin Inter.
 * Ekranlarda fontSize elle yazılmaz, buradan alınır. Ölçek 11 basamaktır; yeni basamak eklemeden önce mevcutlardan biri seçilir.
 */
export const Yazi = {
  /** Rozet sayısı, küçük etiket */
  minik: 10,
  /** Etiket, gün adı */
  etiket: 11,
  /** Küçük yazı, etiket */
  kucuk: 12,
  /** Metin */
  metin: 14,
  /** Kart başlığı */
  kart: 16,
  /** Bölüm başlığı */
  bolum: 18,
  /** Sayfa başlığı */
  sayfa: 22,
  /** Büyük sayaç ve sayılar */
  sayac: 28,
  /** Karşılama başlığı */
  baslik: 32,
  /** Baş harf, büyük simge */
  dev: 40,
  /** Sevdiğim Tasarım sayfa başlığı (Inter Bold); satır yüksekliği 36 */
  sayfaBaslik: 30,
  /** Yıl özeti büyük sayı */
  devSayi: 48,
} as const;
