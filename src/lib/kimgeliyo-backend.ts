import { randomUUID } from 'expo-crypto';
import Storage from 'expo-sqlite/kv-store';

import { createKimGeliyoService } from '@/lib/kimgeliyo-service';

/** Etkinlik ve arkadaş verisi: şimdilik cihazda (expo-sqlite). Modül yüklenirken cihaza dokunulmaz. */
export const kimGeliyoService = createKimGeliyoService({
  store: {
    getItem: (k) => Storage.getItemAsync(k),
    setItem: (k, v) => Storage.setItemAsync(k, v),
    removeItem: async (k) => {
      await Storage.removeItemAsync(k);
    },
  },
  newId: () => randomUUID(),
});
