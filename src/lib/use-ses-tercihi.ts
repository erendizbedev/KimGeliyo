import { useCallback, useEffect, useState } from 'react';

import {
  sesTercihiniYukle,
  sesTercihineAboneOl,
  uygulamaSesleriAcikMi,
  uygulamaSesleriniAyarla,
} from '@/lib/ses-tercih';

/** [uygulama sesleri açık mı, ayarla, kaydedilemedi mi]. */
export function useUygulamaSesleri(): [boolean, (v: boolean) => void, boolean] {
  const [acik, setAcik] = useState(uygulamaSesleriAcikMi());
  const [hata, setHata] = useState(false);
  useEffect(() => {
    const iptal = sesTercihineAboneOl(setAcik);
    void sesTercihiniYukle().then(() => setAcik(uygulamaSesleriAcikMi()));
    return iptal;
  }, []);
  const ayarla = useCallback((v: boolean) => {
    setHata(false);
    void uygulamaSesleriniAyarla(v).then((ok) => setHata(!ok));
  }, []);
  return [acik, ayarla, hata];
}
