/**
 * Klavye açılınca odaktaki yazı kutusunu görünür tutmak için saf hesaplar.
 * (React Native'e bağlı değil; birim testle sınanır.)
 */

/** Kutunun altında / üstünde bırakılacak varsayılan boşluk (dp). */
export const KLAVYE_BOSLUGU = 16;

export type OdakOlcusu = {
  /** Kutunun kaydırılan içerikteki üst kenarı (içerik koordinatı). */
  girdiUst: number;
  /** Kutunun yüksekliği. */
  girdiYukseklik: number;
  /** Şu anki kaydırma miktarı (contentOffset.y). */
  kaydirma: number;
  /** Kaydırma alanının pencerede üst kenarı. */
  alanUst: number;
  /** Kaydırma alanının yüksekliği. */
  alanYukseklik: number;
  /** Klavyenin pencerede üst kenarı (klavye kapalıysa null). */
  klavyeUst: number | null;
  bosluk?: number;
};

/** Kaydırma alanının klavyenin üstünde kalan (görünen) yüksekliği. */
export function gorunurYukseklik(alanUst: number, alanYukseklik: number, klavyeUst: number | null): number {
  const alt = klavyeUst == null ? alanUst + alanYukseklik : Math.min(alanUst + alanYukseklik, klavyeUst);
  return Math.max(0, alt - alanUst);
}

/**
 * Odaktaki kutuyu klavyenin üstünde göstermek için gereken yeni kaydırma.
 * Kutu zaten tamamen görünüyorsa null döner.
 * Kutu görünen alandan uzunsa alt kenarı gösterilir (imleç çoğunlukla yazının sonundadır).
 */
export function odakKaydirmasi(o: OdakOlcusu): number | null {
  const bosluk = o.bosluk ?? KLAVYE_BOSLUGU;
  const gorunen = gorunurYukseklik(o.alanUst, o.alanYukseklik, o.klavyeUst);
  if (gorunen <= 0) return null;
  const ust = o.girdiUst - bosluk;
  const alt = o.girdiUst + o.girdiYukseklik + bosluk;
  let hedef: number | null = null;
  if (alt - o.kaydirma > gorunen) hedef = alt - gorunen;
  else if (ust < o.kaydirma) hedef = ust;
  if (hedef == null) return null;
  hedef = Math.max(0, Math.round(hedef));
  return Math.abs(hedef - o.kaydirma) < 1 ? null : hedef;
}

/**
 * Kutu gerçekten bu kaydırma alanında mı? Alt pencere (Modal) içindeki bir kutu da ağaçta
 * sayfanın altında durabilir; o zaman içerik konumu ile pencere konumu birbirini tutmaz.
 */
export function kutuBuAlandaMi(o: { alanUst: number; kaydirma: number; girdiIcerikUst: number; girdiPencereUst: number }): boolean {
  return Math.abs(o.alanUst - o.kaydirma + o.girdiIcerikUst - o.girdiPencereUst) <= 2;
}
