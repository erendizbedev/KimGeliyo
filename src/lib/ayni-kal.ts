/**
 * Sunucudan aynı veri yeniden gelince eski nesneler korunur: değişmeyen ekranlar ve kartlar yeniden çizilmez.
 */

const ayni = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** İçerik aynıysa eski nesneyi, değilse yenisini döner. */
export function ayniysaKoru<T>(eski: T, yeni: T): T {
  return ayni(eski, yeni) ? eski : yeni;
}

/** Liste: kimliği aynı ve içeriği değişmemiş öğeler eski nesneyle kalır; liste tümüyle aynıysa eski liste döner. */
export function listeyiKoru<T extends { id: string }>(eski: T[], yeni: T[]): T[] {
  const eskiler = new Map(eski.map((x) => [x.id, x]));
  const sonuc = yeni.map((y) => {
    const e = eskiler.get(y.id);
    return e ? ayniysaKoru(e, y) : y;
  });
  return sonuc.length === eski.length && sonuc.every((x, i) => x === eski[i]) ? eski : sonuc;
}
