import { useCallback } from 'react';

const TIK = require('@/assets/sounds/tik-tik.wav');

/** Web sürümü: alçak sesli "tık tık". */
export function useTikTik() {
  return useCallback(() => {
    if (typeof window === 'undefined' || typeof window.Audio === 'undefined') return;
    const kaynak = typeof TIK === 'string' ? TIK : (TIK?.uri ?? TIK?.default);
    if (!kaynak) return;
    const ses = new window.Audio(kaynak);
    ses.play().catch(() => {});
  }, []);
}
