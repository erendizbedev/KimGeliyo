/**
 * Tek yazı ölçeği: 6 adım (Tasarım 311, 18 Ara 2026). Başlık Anton, metin Inter.
 * Değerler tasarımdaki ölçüdür; ARAYUZ_OLCEGI ve ekranaGoreOlcek (src/constants/olcek.ts) bunları telefona göre ölçekler.
 * Ekranlarda fontSize ve lineHeight elle yazılmaz: fontSize Yazi'den, lineHeight aynı adımın YaziSatir değerinden alınır.
 * Yeni adım eklenmez; en yakın adım seçilir.
 */
export const Yazi = {
  /** Etiket, rozet, tarih, yardımcı yazı */
  kucuk: 13,
  /** Gövde metni */
  govde: 15,
  /** Kart ve bölüm başlığı, düğme yazısı */
  vurgu: 17,
  /** Alt başlık, sayfa içi büyük başlık */
  altBaslik: 22,
  /** Sayfa başlığı, sayaç */
  baslik: 30,
  /** Dev başlık, baş harf, büyük sayı */
  dev: 40,
} as const;

/** Her adımın satır yüksekliği (aynı anahtarlar). */
export const YaziSatir: Record<keyof typeof Yazi, number> = {
  kucuk: 18,
  govde: 21,
  vurgu: 24,
  altBaslik: 28,
  baslik: 36,
  dev: 46,
};
