import { findReason } from '@/lib/event-reasons';

/**
 * Profil ekleri (Tasarım 351–354): şehir (konum rozeti) ve sevdiği etkinlikler.
 * Kurallar sunucuyla aynı (api/src/validation.ts, auth.ts): şehir en çok 40 karakter,
 * sevdiği etkinlikler en çok 3, tekrarsız, geçerli sebep anahtarı.
 */
export const CITY_MAX = 40;
export const FAVORI_MAX = 3;

/** Şehir: baştaki/sondaki boşluk atılır, aradaki boşluklar teke iner. */
export function normalizeCity(input: string | null | undefined): string {
  return (input ?? '').replace(/\s+/g, ' ').trim();
}

/** Sunucudan gelen değer → geçerli anahtarlar (bilinmeyen, tekrar ve fazlası atılır). */
export function parseFavoriler(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const k of raw) {
    if (typeof k === 'string' && findReason(k) && !out.includes(k)) out.push(k);
    if (out.length === FAVORI_MAX) break;
  }
  return out;
}

/** Seçiliyse çıkarır; değilse ve yer varsa sona ekler (3 doluysa değişmez). */
export function toggleFavori(list: readonly string[], key: string): string[] {
  if (list.includes(key)) return list.filter((k) => k !== key);
  if (list.length >= FAVORI_MAX || !findReason(key)) return [...list];
  return [...list, key];
}

export type ProfilEkleri = { city: string | null; favorite_reasons: string[] };

/**
 * Yalnızca değişen ekler (eski sunucu bu alanları tanımaz; değişmeyen alan gönderilmez).
 * Şehir boşsa null gider (silinir).
 */
export function ekDegisiklikleri(once: ProfilEkleri, sonra: ProfilEkleri): Partial<ProfilEkleri> {
  const patch: Partial<ProfilEkleri> = {};
  const sehir = normalizeCity(sonra.city) || null;
  if (sehir !== (normalizeCity(once.city) || null)) patch.city = sehir;
  const a = once.favorite_reasons;
  const b = sonra.favorite_reasons;
  if (a.length !== b.length || a.some((k, i) => k !== b[i])) patch.favorite_reasons = [...b];
  return patch;
}
