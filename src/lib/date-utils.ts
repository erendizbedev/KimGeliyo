export const MONTHS_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const WEEKDAYS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const DAYS_LONG_TR = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

/** Ayın takvim ızgarası (Pazartesi başlar). Boş hücreler null; uzunluk 7'nin katı. */
export function monthGrid(year: number, month: number): (number | null)[] {
  const first = new Date(year, month, 1).getDay(); // 0 = Pazar
  const lead = (first + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(d);
  while (cells.length % 7) cells.push(null);
  return cells;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "13 Aralık Cumartesi · 20:30" (Intl'e bağlı değil, her cihazda aynı). */
export function formatEventDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS_TR[d.getMonth()]} ${DAYS_LONG_TR[d.getDay()]} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Kalan süre: [gün, saat, dakika], iki haneli. */
export function countdownParts(targetMs: number, nowMs: number): [string, string, string] {
  const ms = Math.max(0, targetMs - nowMs);
  const d = Math.floor(ms / 86400e3);
  const h = Math.floor((ms % 86400e3) / 3600e3);
  const m = Math.floor((ms % 3600e3) / 60e3);
  return [pad(d), pad(h), pad(m)];
}

/** Türkiye saati (Europe/Istanbul, 2016'dan beri sabit UTC+3); sunucunun ay sınırı buna göre. */
const TR_OFFSET_MS = 3 * 60 * 60_000;

/** Unix ms → Türkiye saatine göre "1 Ocak" (ör. aylık hakkın yenileneceği gün). */
export function formatTrDay(ms: number): string {
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms + TR_OFFSET_MS);
  return `${d.getUTCDate()} ${MONTHS_TR[d.getUTCMonth()]}`;
}

const MONTHS_SHORT_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

/** Kısa tarih: "Çar 16 Ara · 20:00" (ana sayfa kartı). */
export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${WEEKDAYS_TR[(d.getDay() + 6) % 7]} ${d.getDate()} ${MONTHS_SHORT_TR[d.getMonth()]} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const GUN_MS = 86400e3;

/**
 * Yaklaşan buluşma halkası (Doktor, 15 Ara 2026): 1 günden az kala ortada "20:54" ve altında "sa : dk",
 * doluluk kalan/24 saat; 1 gün ve fazlasında "3g" ve altında "4sa 12dk", doluluk min(1, kalan/7 gün).
 */
export function halkaSayaci(targetMs: number, nowMs: number): { ust: string; alt: string; oran: number } {
  const ms = Math.max(0, targetMs - nowMs);
  const h = Math.floor((ms % GUN_MS) / 3600e3);
  const m = Math.floor((ms % 3600e3) / 60e3);
  if (ms < GUN_MS) return { ust: `${pad(h)}:${pad(m)}`, alt: 'sa : dk', oran: ms / GUN_MS };
  return { ust: `${Math.floor(ms / GUN_MS)}g`, alt: `${h}sa ${m}dk`, oran: Math.min(1, ms / (7 * GUN_MS)) };
}
