/**
 * Ana sayfa karşılaması (Tasarım 355–358): telefonun yerel saatine göre.
 * 06:00–11:59 Günaydın · 12:00–17:59 İyi günler · 18:00–22:59 İyi akşamlar · 23:00–05:59 İyi geceler
 */
export type Selam = 'Günaydın' | 'İyi günler' | 'İyi akşamlar' | 'İyi geceler';

export function selamFor(date: Date): Selam {
  const h = date.getHours();
  if (h >= 6 && h < 12) return 'Günaydın';
  if (h >= 12 && h < 18) return 'İyi günler';
  if (h >= 18 && h < 23) return 'İyi akşamlar';
  return 'İyi geceler';
}

/** "Günaydın Ayşe" (ad yoksa yalnızca selam). */
export function selamMetni(ad: string | null | undefined, date: Date): string {
  const isim = (ad ?? '').trim();
  return isim ? `${selamFor(date)} ${isim}` : selamFor(date);
}
