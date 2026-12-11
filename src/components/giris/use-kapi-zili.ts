import { useCallback, useEffect } from 'react';

import { sesCal } from '@/lib/ses';

/** Ekran açıldığında kapı zilini bir kez çalar (kapi-zili.mp3, değişmedi). */
export function useKapiZili(cal = true) {
  useEffect(() => {
    if (cal) sesCal('kapi_zili');
  }, [cal]);
}

/** Dokununca kapı zilini baştan çalan fonksiyon döndürür. */
export function useZilCal() {
  return useCallback(() => sesCal('kapi_zili'), []);
}
