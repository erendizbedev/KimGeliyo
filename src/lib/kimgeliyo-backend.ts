import { randomUUID } from 'expo-crypto';
import Storage from 'expo-sqlite/kv-store';

import { API_BASE_URL, API_TIMEOUT_MS } from '@/lib/api-config';
import { createEntitlementService } from '@/lib/entitlements';
import { createFollowService } from '@/lib/follow-service';
import { createKimGeliyoService } from '@/lib/kimgeliyo-service';
import type { KeyValueStore } from '@/lib/local-auth-service';
import { createPeopleService } from '@/lib/people-service';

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

/**
 * Deneme hesabının (fambo) demo arkadaşlarını takip etme kaydı ve sunucudaki gizlilik
 * seçiminin telefondaki kopyası (çevrimdışı açılış için). Gerçek takip sunucuda: peopleService.
 */
export const followService = createFollowService({
  getItem: (k) => Storage.getItemAsync(k),
  setItem: (k, v) => Storage.setItemAsync(k, v),
  removeItem: async (k) => {
    await Storage.removeItemAsync(k);
  },
});

/** Kişi arama, takip istekleri ve bildirimler: Kim Geliyo? sunucusunda (oturum anahtarıyla). */
export const peopleService = createPeopleService({
  baseUrl: API_BASE_URL,
  timeoutMs: API_TIMEOUT_MS,
  store: deviceStore,
  fetch: (input, init) => fetch(input, init),
});
