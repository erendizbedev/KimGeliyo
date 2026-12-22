/**
 * Ana Sayfa selamı (9.14): telefonun yerel saatine göre.
 * 06:00–11:59 Günaydın · 12:00–17:59 İyi günler · 18:00–22:59 İyi akşamlar · 23:00–05:59 İyi geceler.
 */
export function selamSozu(saat: number): string {
  const h = ((Math.floor(saat) % 24) + 24) % 24;
  if (h >= 6 && h < 12) return 'Günaydın';
  if (h >= 12 && h < 18) return 'İyi günler';
  if (h >= 18 && h < 23) return 'İyi akşamlar';
  return 'İyi geceler';
}

/** "Günaydın Fambo" gibi tek satır; ad yoksa yalnız selam. */
export function selamYazisi(ad: string | null | undefined, zaman: Date | number = new Date()): string {
  const d = typeof zaman === 'number' ? new Date(zaman) : zaman;
  const soz = selamSozu(d.getHours());
  const isim = (ad ?? '').trim();
  return isim ? `${soz} ${isim}` : soz;
}
