import { MONTHS_TR } from '@/lib/date-utils';

/** Doğum tarihi biçimi: "YYYY-AA-GG" (saat dilimi yok, her cihazda aynı gün). */
export type BirthDate = string;

export type ZodiacSignId =
  | 'aries'
  | 'taurus'
  | 'gemini'
  | 'cancer'
  | 'leo'
  | 'virgo'
  | 'libra'
  | 'scorpio'
  | 'sagittarius'
  | 'capricorn'
  | 'aquarius'
  | 'pisces';

export type ZodiacSign = {
  id: ZodiacSignId;
  /** Türkçe adı */ name: string;
  /** Başlangıç [ay (1-12), gün] — dahil */ from: readonly [number, number];
  /** Bitiş [ay (1-12), gün] — dahil */ to: readonly [number, number];
};

/** 12 burç ve tarih aralıkları (tropikal burçlar, yaygın kullanılan sınırlar). */
export const ZODIAC_SIGNS: readonly ZodiacSign[] = [
  { id: 'capricorn', name: 'Oğlak', from: [12, 22], to: [1, 19] },
  { id: 'aquarius', name: 'Kova', from: [1, 20], to: [2, 18] },
  { id: 'pisces', name: 'Balık', from: [2, 19], to: [3, 20] },
  { id: 'aries', name: 'Koç', from: [3, 21], to: [4, 19] },
  { id: 'taurus', name: 'Boğa', from: [4, 20], to: [5, 20] },
  { id: 'gemini', name: 'İkizler', from: [5, 21], to: [6, 20] },
  { id: 'cancer', name: 'Yengeç', from: [6, 21], to: [7, 22] },
  { id: 'leo', name: 'Aslan', from: [7, 23], to: [8, 22] },
  { id: 'virgo', name: 'Başak', from: [8, 23], to: [9, 22] },
  { id: 'libra', name: 'Terazi', from: [9, 23], to: [10, 22] },
  { id: 'scorpio', name: 'Akrep', from: [10, 23], to: [11, 21] },
  { id: 'sagittarius', name: 'Yay', from: [11, 22], to: [12, 21] },
];

/** Seçilebilecek en eski doğum yılı. */
export const MIN_BIRTH_YEAR = 1900;

const RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "YYYY-AA-GG" → {y, m (1-12), d}; takvimde olmayan tarih (31 Nisan, 29 Şubat 2023) null. */
export function parseBirthDate(value: unknown): { y: number; m: number; d: number } | null {
  if (typeof value !== 'string') return null;
  const match = RE.exec(value);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
}

/** Ayın gün sayısı (m: 1-12). */
export function daysInMonth(y: number, m: number): number {
  return new Date(y, m, 0).getDate();
}

/** {y, m (1-12), d} → "YYYY-AA-GG". */
export function toBirthDate(y: number, m: number, d: number): BirthDate {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Cihazın yerel saatine göre bugünün tarihi ("YYYY-AA-GG"). */
export function todayBirthDate(now: number = Date.now()): BirthDate {
  const t = new Date(now);
  return toBirthDate(t.getFullYear(), t.getMonth() + 1, t.getDate());
}

/**
 * Doğum tarihi geçerli mi: gerçek bir takvim günü, 1900 ve sonrası, bugünden sonra değil.
 * Yaş şartı yok.
 */
export function isValidBirthDate(value: unknown, now: number = Date.now()): value is BirthDate {
  const p = parseBirthDate(value);
  if (!p || p.y < MIN_BIRTH_YEAR) return false;
  // Aynı biçimdeki tarihler metin olarak karşılaştırılabilir.
  return (value as string) <= todayBirthDate(now);
}

/** Ay ve günden burç. */
export function zodiacFor(month: number, day: number): ZodiacSign {
  const md = month * 100 + day;
  for (const s of ZODIAC_SIGNS) {
    const from = s.from[0] * 100 + s.from[1];
    const to = s.to[0] * 100 + s.to[1];
    // Oğlak yıl sonunu aşar (22 Aralık – 19 Ocak).
    if (from <= to ? md >= from && md <= to : md >= from || md <= to) return s;
  }
  // Ulaşılmaz: aralıklar bütün yılı kapsar (birim testi doğrular).
  return ZODIAC_SIGNS[0];
}

/** Doğum tarihinden burç; tarih yok ya da geçersizse null. */
export function zodiacFromBirthDate(value: string | null | undefined): ZodiacSign | null {
  const p = parseBirthDate(value);
  return p ? zodiacFor(p.m, p.d) : null;
}

/** "15 Mart 1995" */
export function formatBirthDate(value: string | null | undefined): string {
  const p = parseBirthDate(value);
  return p ? `${p.d} ${MONTHS_TR[p.m - 1]} ${p.y}` : '';
}
