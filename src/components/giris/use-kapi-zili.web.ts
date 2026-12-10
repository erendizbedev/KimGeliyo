import { useCallback, useEffect } from 'react';

const ZIL = require('@/assets/sounds/kapi-zili.mp3');

/** Web sürümü: sunucu tarafında Audio olmadığı için sesi yalnızca tarayıcıda oluşturur. */
export function useKapiZili(cal = true) {
  useEffect(() => {
    if (!cal || typeof window === 'undefined' || typeof window.Audio === 'undefined') return;
    const kaynak = typeof ZIL === 'string' ? ZIL : (ZIL?.uri ?? ZIL?.default);
    if (!kaynak) return;
    const ses = new window.Audio(kaynak);
    // Tarayıcılar etkileşimsiz sesi engelleyebilir; engellenirse sessizce geç.
    ses.play().catch(() => {});
    return () => ses.pause();
  }, [cal]);
}

/** Web sürümü: dokununca kapı zilini çalar. */
export function useZilCal() {
  return useCallback(() => {
    if (typeof window === 'undefined' || typeof window.Audio === 'undefined') return;
    const kaynak = typeof ZIL === 'string' ? ZIL : (ZIL?.uri ?? ZIL?.default);
    if (kaynak) new window.Audio(kaynak).play().catch(() => {});
  }, []);
}
