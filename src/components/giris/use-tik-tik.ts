import { useCallback } from 'react';

import { sesCal } from '@/lib/ses';

/** Yeni buluşma düğmesi: kapı zili yerine alçak, yumuşak "tık tık" (Uygulama sesleri ayarına uyar). */
export function useTikTik() {
  return useCallback(() => sesCal('tik_tik'), []);
}
