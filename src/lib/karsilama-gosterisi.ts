/**
 * Karşılama ekranı gösterisi (9.17): 5 yuvalı ikon yayı ve örnek davet kartları. Yerel veri, sunucu isteği yok.
 */

/** assets/images/etkinlik-3d içindeki 12 ikon (sıra sabit). */
export const GOSTERI_IKON_SAYISI = 12;
export const YUVA_SAYISI = 5;
/** Yuva başına ikon süresi ve yuvalar arası gecikme (ms). */
export const YUVA_SURESI_MS = 1800;
export const YUVA_GECIKME_MS = 180;
/** Örnek davet kartının ekranda kalma süresi (ms). */
export const KART_SURESI_MS = 2400;

export type YuvaGecisi = 'flip' | 'dusme' | 'piksel' | 'buyume' | 'kayma';
/** Her yuvanın kendi geçişi (soldan sağa). */
export const YUVA_GECISLERI: readonly YuvaGecisi[] = ['flip', 'dusme', 'piksel', 'buyume', 'kayma'];

/**
 * Yuvanın `adim`. turdaki ikon sırası (0..11). Yuvalar aynı anda farklı ikon gösterir:
 * başlangıçta yuva i, i*… ikonla başlar; her adımda bir sonraki ikona geçer.
 */
export function yuvaIkonu(yuva: number, adim: number, ikonSayisi = GOSTERI_IKON_SAYISI): number {
  const n = Math.max(1, Math.floor(ikonSayisi));
  const bas = Math.floor((yuva * n) / YUVA_SAYISI);
  return (((bas + adim) % n) + n) % n;
}

/** Yay düzeni: kenardakiler küçük ve hafif eğik, ortadaki en büyük ve en yukarıda. */
export type YuvaDuzeni = { boyut: number; aci: number; asagi: number };
export const YAY_DUZENI: readonly YuvaDuzeni[] = [
  { boyut: 50, aci: -14, asagi: 40 },
  { boyut: 62, aci: -7, asagi: 12 },
  { boyut: 78, aci: 0, asagi: 0 },
  { boyut: 62, aci: 7, asagi: 12 },
  { boyut: 50, aci: 14, asagi: 40 },
];

/**
 * Piksel piksel belirme: ızgaradaki hücrenin görünmeye başladığı eşik (0..1). Hücreler karışık
 * ama her seferinde aynı sırayla açılır (sabit karıştırma), böylece "piksel piksel" görünür.
 */
export function pikselEsigi(hucre: number, hucreSayisi: number): number {
  const n = Math.max(1, hucreSayisi);
  // 7 ile n aralarında asal olduğunda (n=16) her hücre farklı sıra alır.
  const sira = (hucre * 7 + 3) % n;
  return sira / n;
}

export type OrnekDavet = { reason: string; baslik: string; zaman: string; yer: string; adlar: string[]; gelen: number };

/** Örnek davet kartları (yerel, gerçek kişi değil). */
export const ORNEK_DAVETLER: readonly OrnekDavet[] = [
  { reason: 'hali-saha', baslik: 'Perşembe halı saha', zaman: 'Per 21:00', yer: 'Yıldız Spor Tesisi', adlar: ['Ece', 'Mert', 'Can', 'Deniz'], gelen: 6 },
  { reason: 'kahvalti', baslik: 'Pazar kahvaltısı', zaman: 'Paz 10:30', yer: 'Moda Sahil', adlar: ['Selin', 'Ali', 'Zeynep', 'Kaan'], gelen: 6 },
  { reason: 'dogum-gunu', baslik: 'Ayşe’nin doğum günü', zaman: 'Cmt 19:00', yer: 'Kadıköy', adlar: ['Ayşe', 'Burak', 'Elif', 'Onur'], gelen: 6 },
  { reason: 'sinema', baslik: 'Cuma sinema gecesi', zaman: 'Cum 20:15', yer: 'Kanyon', adlar: ['Derya', 'Emre', 'Gizem', 'Umut'], gelen: 6 },
  { reason: 'konser', baslik: 'Açık hava konseri', zaman: 'Cmt 21:30', yer: 'Harbiye', adlar: ['Melis', 'Kerem', 'İpek', 'Sarp'], gelen: 6 },
];

/** Sıradaki kart (döngüsel). */
export function sonrakiKart(i: number, uzunluk = ORNEK_DAVETLER.length): number {
  const n = Math.max(1, uzunluk);
  return (((i + 1) % n) + n) % n;
}
