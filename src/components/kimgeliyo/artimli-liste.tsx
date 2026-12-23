import { Fragment, type ReactNode } from 'react';

import { useArtimliListe } from '@/hooks/use-artimli-liste';

/** `Screen` içindeki uzun listeyi parça parça çizer (use-artimli-liste.ts): görünüm aynı, ilk çizim kısa. */
export function ArtimliListe<T extends { id: string }>({ ogeler, ciz }: { ogeler: readonly T[]; ciz: (oge: T) => ReactNode }) {
  return useArtimliListe(ogeler).map((o) => <Fragment key={o.id}>{ciz(o)}</Fragment>);
}
