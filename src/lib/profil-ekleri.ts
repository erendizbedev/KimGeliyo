/**
 * Profil ekleri (9.11, 9.13): şehir (konum rozeti) ve sevdiği etkinlik türleri (en çok 3).
 * Sunucu alanları: `city` (string|null, en çok 40), `favorite_reasons` (sebep kimliği dizisi, en çok 3).
 * Eski sunucu alanı göndermezse boş sayılır.
 */
import { findReason } from '@/lib/event-reasons';

export const CITY_MAX = 40;
export const FAVORITE_REASONS_MAX = 3;

/** Şehir metnini düzenler: boşlukları sadeleştirir, en çok 40 karakter; boşsa null. */
export function normalizeCity(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(/\s+/g, ' ').trim().slice(0, CITY_MAX).trim();
  return s || null;
}

/** Sevdiği etkinlikler: bilinen, tekrarsız sebep kimlikleri; en çok 3. */
export function normalizeFavoriteReasons(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const k of v) {
    if (typeof k !== 'string' || out.includes(k) || !findReason(k)) continue;
    out.push(k);
    if (out.length >= FAVORITE_REASONS_MAX) break;
  }
  return out;
}

/**
 * Seçimi aç/kapa: seçiliyse çıkarır; değilse ve sınır dolmadıysa ekler (sınır doluysa değişmez).
 */
export function toggleFavoriteReason(list: readonly string[], key: string, max = FAVORITE_REASONS_MAX): string[] {
  if (list.includes(key)) return list.filter((k) => k !== key);
  if (list.length >= max) return [...list];
  return [...list, key];
}
