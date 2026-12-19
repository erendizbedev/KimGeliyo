/**
 * Erişilebilirlik tercihi (Ayarlar): yazı boyutu ve yüksek kontrast. Telefonda saklanır (ERISILEBILIRLIK_KEY), sunucuya gitmez.
 * Uygulama: src/lib/arayuz-olcegi.ts (yazı çarpanı + kontrast), sağlayıcı: src/lib/erisilebilirlik-context.tsx.
 */
import { ERISILEBILIRLIK_KEY, type KeyValueStore } from '@/lib/session-store';

export type YaziBoyutu = 'standart' | 'buyuk' | 'cokBuyuk';

export type ErisilebilirlikTercihi = { yaziBoyutu: YaziBoyutu; yuksekKontrast: boolean };

/** Yazı boyutu → yazı çarpanı (fontSize ve lineHeight). */
export const YAZI_BOYUTU_CARPANI: Record<YaziBoyutu, number> = { standart: 1, buyuk: 1.15, cokBuyuk: 1.3 };

/** Ayarlar ekranındaki seçenekler (sırasıyla). */
export const YAZI_BOYUTU_SECENEKLERI: readonly { anahtar: YaziBoyutu; etiket: string }[] = [
  { anahtar: 'standart', etiket: 'Standart' },
  { anahtar: 'buyuk', etiket: 'Büyük' },
  { anahtar: 'cokBuyuk', etiket: 'Çok büyük' },
];

export const VARSAYILAN_TERCIH: ErisilebilirlikTercihi = { yaziBoyutu: 'standart', yuksekKontrast: false };

const yaziBoyutuMu = (v: unknown): v is YaziBoyutu => typeof v === 'string' && v in YAZI_BOYUTU_CARPANI;

/** Saklanan metni tercihe çevirir; bozuk ya da eksik alanlar varsayılana düşer. */
export function tercihiCoz(metin: string | null | undefined): ErisilebilirlikTercihi {
  if (!metin) return VARSAYILAN_TERCIH;
  try {
    const v = JSON.parse(metin) as Partial<Record<keyof ErisilebilirlikTercihi, unknown>> | null;
    return {
      yaziBoyutu: yaziBoyutuMu(v?.yaziBoyutu) ? v.yaziBoyutu : VARSAYILAN_TERCIH.yaziBoyutu,
      yuksekKontrast: v?.yuksekKontrast === true,
    };
  } catch {
    return VARSAYILAN_TERCIH;
  }
}

export function tercihiYaz(t: ErisilebilirlikTercihi): string {
  return JSON.stringify({ yaziBoyutu: t.yaziBoyutu, yuksekKontrast: t.yuksekKontrast });
}

/** Telefondan okur; okunamazsa varsayılan. */
export async function tercihiYukle(store: KeyValueStore): Promise<ErisilebilirlikTercihi> {
  try {
    return tercihiCoz(await store.getItem(ERISILEBILIRLIK_KEY));
  } catch {
    return VARSAYILAN_TERCIH;
  }
}

/** Telefona yazar; yazılamazsa sessizce geçer (tercih bu oturumda yine geçerli). */
export async function tercihiKaydet(store: KeyValueStore, t: ErisilebilirlikTercihi): Promise<void> {
  try {
    await store.setItem(ERISILEBILIRLIK_KEY, tercihiYaz(t));
  } catch {
    // Depo kilitli: bir sonraki değişiklikte yeniden yazılır.
  }
}
