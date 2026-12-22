import { useCallback, useSyncExternalStore } from 'react';

import { deviceStore } from '@/lib/auth-backend';
import { titresimAcikMi, titresimeAboneOl, titresimiAyarla } from '@/lib/titresim';

/** [titreşim açık mı, ayarla]. */
export function useTitresim(): [boolean, (v: boolean) => void] {
  const acik = useSyncExternalStore(titresimeAboneOl, titresimAcikMi, titresimAcikMi);
  const ayarla = useCallback((v: boolean) => void titresimiAyarla(v, deviceStore), []);
  return [acik, ayarla];
}
