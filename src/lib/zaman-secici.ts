/**
 * "Ne zaman?" penceresi (tek hafta takvim + saat cetveli) için saf hesaplar.
 * Saat günün dakikası olarak tutulur: 0 = 00:00, 1439 = 23:59.
 */

/** −/+ düğmeleri ve cetvel bu adımla ilerler (dakika). */
export const ZAMAN_ADIMI = 15;
/** Günün son seçilebilir dakikası (23:45). */
export const SON_DAKIKA = 24 * 60 - ZAMAN_ADIMI;
/** Altta tek dokunuşla seçilen saatler. */
export const HIZLI_SAATLER = [19 * 60, 20 * 60, 20 * 60 + 30, 21 * 60];

const pad = (n: number) => String(n).padStart(2, '0');

export function saatYazisi(dakika: number): string {
  return `${pad(Math.floor(dakika / 60))}:${pad(dakika % 60)}`;
}

const sinirla = (d: number) => Math.min(SON_DAKIKA, Math.max(0, d));

/** Bir sonraki (yon 1) ya da bir önceki (yon -1) 15 dakikalık dilim; gün içinde kalır. */
export function adimla(dakika: number, yon: 1 | -1): number {
  const k = dakika / ZAMAN_ADIMI;
  const hedef = yon > 0 ? Math.floor(k) + 1 : Math.ceil(k) - 1;
  return sinirla(hedef * ZAMAN_ADIMI);
}

/** Cetvel kaydırma konumu (px) → en yakın 15 dakikalık dilim. */
export function cetveldenDakika(x: number, cizgiAraligi: number): number {
  return sinirla(Math.round(x / cizgiAraligi) * ZAMAN_ADIMI);
}

/** Dakika → cetvel kaydırma konumu (px). */
export function cetvelKonumu(dakika: number, cizgiAraligi: number): number {
  return (sinirla(dakika) / ZAMAN_ADIMI) * cizgiAraligi;
}

/** Verilen günün haftasının pazartesisi (saat 00:00). */
export function haftaBasi(gun: Date): Date {
  const d = new Date(gun.getFullYear(), gun.getMonth(), gun.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** Pazartesiden başlayan 7 gün. */
export function haftaGunleri(pazartesi: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => new Date(pazartesi.getFullYear(), pazartesi.getMonth(), pazartesi.getDate() + i));
}

/** Haftanın hangi aya ait gösterileceği: perşembenin ayı (ISO hafta kuralı). */
export function haftaninAyi(pazartesi: Date): { y: number; m: number } {
  const p = new Date(pazartesi.getFullYear(), pazartesi.getMonth(), pazartesi.getDate() + 3);
  return { y: p.getFullYear(), m: p.getMonth() };
}
