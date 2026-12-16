/**
 * Yazı boyu ölçeği (onaylanan "Bricolage Grotesque + Inter" tasarımı, docs/tasarim/yazi-bricolage/).
 * Değerler tasarımdaki ölçüdür; ARAYUZ_OLCEGI (src/constants/olcek.ts) bunları ayrıca küçültür.
 * Başlıklar Bricolage Grotesque (500), logo ve büyük sayılar Bricolage Grotesque (600), metin Inter.
 * Ekranlarda fontSize elle yazılmaz, buradan alınır.
 */
export const Yazi = {
  /** Halka altı minik yazı */
  mikro: 9,
  /** Rozet sayısı, küçük etiket */
  minik: 10,
  /** Etiket, gün adı */
  etiket: 11,
  /** Küçük yazı, etiket */
  kucuk: 12,
  /** Yardımcı satır, hap yazısı */
  ara: 13,
  /** Metin */
  metin: 14,
  /** Vurgulu metin, isim */
  vurgu: 15,
  /** Kart başlığı */
  kart: 16,
  /** Büyük kart başlığı */
  kartBuyuk: 17,
  /** Bölüm başlığı */
  bolum: 18,
  /** Öne çıkan başlık (canlı etkinlik) */
  oneCikan: 19,
  /** Halka içi sayı */
  rakam: 20,
  /** Sayfa başlığı */
  sayfa: 22,
  /** Emoji */
  emoji: 24,
  /** Büyük sayaç ve sayılar */
  sayac: 28,
  /** Karşılama başlığı */
  baslik: 32,
  /** Profil ismi */
  isim: 38,
  /** Baş harf, büyük simge */
  dev: 40,
  /** Yıl özeti büyük sayı */
  devSayi: 48,
} as const;
