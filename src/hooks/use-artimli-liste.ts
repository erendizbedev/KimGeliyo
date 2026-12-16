import { createContext, use, useEffect, useState } from 'react';

/**
 * Uzun listeleri parça parça çizer (görünüm aynı): önce ilk `sayfa` öğe, sayfa sonuna yaklaştıkça
 * sıradaki parça eklenir. Ekran (`Screen`) kaydırma alanının sonuna yaklaşıldığını bu bağlamla duyurur.
 * Bağlam yoksa (Screen dışında) liste olduğu gibi döner.
 */
export type SonaYakinDinleyici = () => void;
export const SonaYakinContext = createContext<((fn: SonaYakinDinleyici) => () => void) | null>(null);

/** Alt kenara bu kadar (px) yaklaşınca sıradaki parça eklenir: kullanıcı boşluk görmez. */
export const SONA_YAKIN_PX = 1200;

export function useArtimliListe<T>(items: readonly T[], sayfa = 20): readonly T[] {
  const abone = use(SonaYakinContext);
  const [limit, setLimit] = useState(sayfa);
  const eksik = !!abone && items.length > limit;
  useEffect(() => {
    if (!abone || !eksik) return;
    return abone(() => setLimit((l) => l + sayfa));
  }, [abone, eksik, sayfa]);
  return abone ? items.slice(0, limit) : items;
}
