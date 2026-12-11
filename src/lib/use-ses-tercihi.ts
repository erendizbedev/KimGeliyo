import { useCallback, useEffect, useState } from 'react';

import {
  sesTercihiniYukle,
  sesTercihineAboneOl,
  uygulamaSesleriAcikMi,
  uygulamaSesleriniAyarla,
} from '@/lib/ses-tercih';

/** [uygulama sesleri açık mı, ayarla]. */
export function useUygulamaSesleri(): [boolean, (v: boolean) => void] {
  const [acik, setAcik] = useState(uygulamaSesleriAcikMi());
  useEffect(() => {
    const iptal = sesTercihineAboneOl(setAcik);
    void sesTercihiniYukle().then(() => setAcik(uygulamaSesleriAcikMi()));
    return iptal;
  }, []);
  const ayarla = useCallback((v: boolean) => {
    void uygulamaSesleriniAyarla(v);
  }, []);
  return [acik, ayarla];
}
