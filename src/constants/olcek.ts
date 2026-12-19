/**
 * Arayüz ölçeği: bütün yazı, boşluk, kart ve buton ölçüleri tek yerden ayarlanır.
 * 1 = tasarımdaki ölçü. 0.9 = her şey %10 küçük; oran, renk ve hizalama aynı kalır.
 * Uygulama açılırken StyleSheet.create bu ölçekle çalışır (bkz. src/lib/arayuz-olcegi.ts).
 */
export const ARAYUZ_OLCEGI = 0.9;

/** Küçültmeden sonra dokunma alanı bunun altına inmez (dp). */
/** Tasarımın çizildiği ekran genişliği (dp). */
export const TASARIM_GENISLIGI = 390;

/**
 * Telefona göre ölçek (Fambo, 18 Ara 2026): dar ekranda biraz küçülür, geniş ekranda biraz büyür.
 * Sınırlar: tasarımın %90'ı ile %108'i arası; sonuç ARAYUZ_OLCEGI ile çarpılır.
 */
export function ekranaGoreOlcek(genislik: number, olcek: number = ARAYUZ_OLCEGI): number {
  if (!genislik || !Number.isFinite(genislik)) return olcek;
  const oran = Math.min(1.08, Math.max(0.9, genislik / TASARIM_GENISLIGI));
  return Math.round(olcek * oran * 1000) / 1000;
}

export const MIN_DOKUNMA = 44;
/** Küçültmeden sonra yazı bunun altına inmez (okunurluk). */
export const MIN_YAZI = 11;

/** Ölçeklenen sayısal stil anahtarları. borderWidth, flex, opacity, zIndex vb. değişmez. */
const OLCEKLENEN = new Set([
  'fontSize',
  'lineHeight',
  'letterSpacing',
  'width',
  'height',
  'minWidth',
  'minHeight',
  'maxWidth',
  'maxHeight',
  'gap',
  'rowGap',
  'columnGap',
  'padding',
  'paddingTop',
  'paddingBottom',
  'paddingLeft',
  'paddingRight',
  'paddingStart',
  'paddingEnd',
  'paddingHorizontal',
  'paddingVertical',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginStart',
  'marginEnd',
  'marginHorizontal',
  'marginVertical',
  'borderRadius',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  'top',
  'bottom',
  'left',
  'right',
  'start',
  'end',
]);

/** Dokunma alanı olabilecek ölçüler ve 44dp tabanının uygulandığı en küçük asıl değer. */
const DOKUNMA: Record<string, number> = { width: MIN_DOKUNMA, height: MIN_DOKUNMA, minWidth: 36, minHeight: 36 };

/** Yazı boyu çarpanından (Ayarlar > Yazı boyutu) etkilenen anahtarlar; düzen ölçüleri (genişlik, boşluk) etkilenmez. */
const YAZI_ANAHTARLARI = new Set(['fontSize', 'lineHeight']);

/**
 * Tek bir stil değerini ölçekler. Sayı olmayan ('100%', 'auto') ve küçük (|v| ≤ 2) değerler aynı kalır.
 * `yazi`: yazı boyu çarpanı (1 / 1.15 / 1.3); yalnız fontSize ve lineHeight'a uygulanır.
 */
export function olcekDeger(anahtar: string, deger: unknown, olcek: number = ARAYUZ_OLCEGI, yazi = 1): unknown {
  if (typeof deger !== 'number' || !Number.isFinite(deger) || !OLCEKLENEN.has(anahtar)) return deger;
  const carpan = YAZI_ANAHTARLARI.has(anahtar) ? olcek * yazi : olcek;
  if (Math.abs(deger) <= 2 || carpan === 1) return deger;
  if (anahtar === 'letterSpacing') return Math.round(deger * olcek * 10) / 10;
  let sonuc = Math.round(deger * carpan);
  if (anahtar in DOKUNMA && deger >= DOKUNMA[anahtar]) sonuc = Math.max(sonuc, MIN_DOKUNMA);
  if (anahtar === 'fontSize' && deger >= MIN_YAZI) sonuc = Math.max(sonuc, MIN_YAZI);
  return sonuc;
}

/** Tek bir stil nesnesini ölçekler (yeni nesne döner). */
export function olcekStil<T extends Record<string, unknown>>(stil: T, olcek: number = ARAYUZ_OLCEGI, yazi = 1): T {
  const yeni: Record<string, unknown> = {};
  for (const anahtar of Object.keys(stil)) yeni[anahtar] = olcekDeger(anahtar, stil[anahtar], olcek, yazi);
  return yeni as T;
}

/** StyleSheet.create'e verilen stil grubunu ölçekler. */
export function olcekStiller<T extends Record<string, unknown>>(stiller: T, olcek: number = ARAYUZ_OLCEGI, yazi = 1): T {
  if ((olcek === 1 && yazi === 1) || stiller == null || typeof stiller !== 'object') return stiller;
  const yeni: Record<string, unknown> = {};
  for (const ad of Object.keys(stiller)) {
    const stil = stiller[ad];
    yeni[ad] = stil && typeof stil === 'object' && !Array.isArray(stil) ? olcekStil(stil as Record<string, unknown>, olcek, yazi) : stil;
  }
  return yeni as T;
}
