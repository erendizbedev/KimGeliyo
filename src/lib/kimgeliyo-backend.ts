import { randomUUID } from 'expo-crypto';
import Storage from 'expo-sqlite/kv-store';

import { createEntitlementService } from '@/lib/entitlements';
import { createFollowService } from '@/lib/follow-service';
import { createKimGeliyoService } from '@/lib/kimgeliyo-service';
import type { KeyValueStore } from '@/lib/local-auth-service';

const deviceStore: KeyValueStore = {
  getItem: (k) => Storage.getItemAsync(k),
  setItem: (k, v) => Storage.setItemAsync(k, v),
  removeItem: async (k) => {
    await Storage.removeItemAsync(k);
  },
};

/**
 * Premium durumu ve aylık etkinlik sayacı: şimdilik cihazda. Uygulama silinip yeniden
 * kurulursa sayaç sıfırlanır; sunucu bağlanınca aynı arayüzle sunucuya taşınacak.
 */
export const entitlementService = createEntitlementService({ store: deviceStore });

/** Etkinlik ve arkadaş verisi: şimdilik cihazda (expo-sqlite). Modül yüklenirken cihaza dokunulmaz. */
export const kimGeliyoService = createKimGeliyoService({
  store: deviceStore,
  newId: () => randomUUID(),
  entitlements: entitlementService,
});

/** Takip ve profil gizliliği: şimdilik cihazda. */
export const followService = createFollowService({
  getItem: (k) => Storage.getItemAsync(k),
  setItem: (k, v) => Storage.setItemAsync(k, v),
  removeItem: async (k) => {
    await Storage.removeItemAsync(k);
  },
});
