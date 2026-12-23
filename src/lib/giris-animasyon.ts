/**
 * Giriş ekranı animasyonu (Tasarım 363): yay üzerindeki 5 ikon yuvası ve kayan örnek davet kartı.
 * Tümü yerel veri; sunucuya istek yok.
 */

/** Yuva sayısı, ikon sayısı (assets/images/etkinlik-3d) ve süreler (ms). */
export const YUVA_SAYISI = 5;
export const IKON_SAYISI = 12;
export const YUVA_SURESI_MS = 1800;
export const YUVA_ARALIGI_MS = 260;
export const KART_SURESI_MS = 2400;

/**
 * Yuvanın `adim`. değişimde göstereceği ikonun sırası. Aynı adımda beş yuva hep farklı ikon
 * gösterir; her yuva zamanla 12 ikonun hepsinden geçer.
 */
export function yuvaIkonu(yuva: number, adim: number, ikonSayisi = IKON_SAYISI, yuvaSayisi = YUVA_SAYISI): number {
  const n = (yuva + adim * yuvaSayisi) % ikonSayisi;
  return n < 0 ? n + ikonSayisi : n;
}

export type OrnekDavet = { reason: string; baslik: string; zamanYer: string; gelen: number };

/** Kayan örnek davet kartları (yalnızca tanıtım). */
export const ORNEK_DAVETLER: readonly OrnekDavet[] = [
  { reason: 'kahvalti', baslik: 'Cumartesi kahvaltısı', zamanYer: 'Yarın 10:00 · Moda Sahili', gelen: 6 },
  { reason: 'konser', baslik: 'Konser gecesi', zamanYer: 'Cmt 22:00 · Harbiye', gelen: 7 },
  { reason: 'parti', baslik: 'Yılbaşı partisi', zamanYer: '31 Ara 22:00 · Ev', gelen: 12 },
  { reason: 'piknik', baslik: 'Belgrad pikniği', zamanYer: 'Pazar 11:00 · Belgrad', gelen: 9 },
];

/** Örnek kartın avatar adları: ilk dördü sabit baş harfler, gerisi "+N" olarak sayılır. */
export function ornekAdlar(gelen: number): string[] {
  const temel = ['Fatma', 'Emre', 'Ayşe', 'Zeynep'];
  return Array.from({ length: Math.max(0, gelen) }, (_, i) => temel[i] ?? `Kişi ${i + 1}`);
}

/** "Piksel piksel" belirme: 4x4 ızgaranın hücrelerinin kalkış sırası (karışık ama sabit). */
export const PIKSEL_SIRASI: readonly number[] = [5, 14, 0, 10, 3, 12, 7, 1, 15, 8, 2, 11, 6, 13, 4, 9];
