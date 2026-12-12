/**
 * Yazı boyu ölçeği (onaylanan "Bricolage Grotesque + Inter" tasarımı, docs/tasarim/yazi-bricolage/).
 * Değerler tasarımdaki ölçüdür; ARAYUZ_OLCEGI (src/constants/olcek.ts) bunları ayrıca küçültür.
 * Başlıklar Bricolage Grotesque (500), logo ve büyük sayılar Bricolage Grotesque (600), metin Inter.
 */
export const Yazi = {
  /** Sayfa başlığı */
  sayfa: 22,
  /** Bölüm başlığı */
  bolum: 18,
  /** Kart başlığı */
  kart: 16,
  /** Metin */
  metin: 14,
  /** Küçük yazı, etiket */
  kucuk: 12,
  /** Büyük sayaç ve sayılar */
  sayac: 28,
} as const;
