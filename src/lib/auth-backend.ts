import { Directory, Paths } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';

import { API_BASE_URL, API_TIMEOUT_MS } from '@/lib/api-config';
import type { AuthService } from '@/lib/auth-service';
import { createRemoteAuthService } from '@/lib/remote-auth-service';
import { clearStaleData, staleKeys, TOKEN_KEY, type KeyValueStore } from '@/lib/session-store';

/**
 * Uygulamanın kullandığı hesap servisi: Kim Geliyo? sunucusu (api.kimgeliyo.com).
 * Telefonda yalnızca oturum anahtarı durur (session-store.ts).
 * Not: Modül yüklenirken tarayıcı/cihaz globallerine dokunulmaz (derlemede Node'da da yüklenir).
 */
export const deviceStore: KeyValueStore = {
  getItem: (k) => Storage.getItemAsync(k),
  setItem: (k, v) => Storage.setItemAsync(k, v),
  removeItem: async (k) => {
    await Storage.removeItemAsync(k);
  },
};

/**
 * Açılışta ilk ekranı bekletmeden okur (telefonda birkaç ms). null = kayıt yok; undefined = hemen okunamadı
 * (web ya da depo hatası): çağıran `deviceStore` ile sonradan okur.
 */
export function depodanHemenOku(k: string): string | null | undefined {
  if (Platform.OS === 'web') return undefined;
  try {
    return Storage.getItemSync(k);
  } catch {
    return undefined;
  }
}

/** Oturum anahtarı (sunucuya giden her istekte). */
export const getToken = () => deviceStore.getItem(TOKEN_KEY);

export const authService: AuthService = createRemoteAuthService({
  baseUrl: API_BASE_URL,
  timeoutMs: API_TIMEOUT_MS,
  store: deviceStore,
  fetch: (input, init) => fetch(input, init),
});

/** Eski sürümlerin telefona kopyaladığı profil fotoğrafları ve web'deki profil önbelleği. */
async function removeOldFiles() {
  try {
    const dir = new Directory(Paths.document, 'avatars');
    if (dir.exists) dir.delete();
  } catch {
    // Web'de ya da izin yoksa geç.
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('kimgeliyo.') && staleKeys([k]).length) keys.push(k);
      }
      keys.forEach((k) => localStorage.removeItem(k));
    }
  } catch {
    // localStorage yoksa geç.
  }
}

/**
 * Güncellemeden sonra eski yerel veriyi (hesaplar, etkinlikler, demo arkadaşlar, Premium sayacı,
 * profil önbelleği, ses tercihi, fotoğraf kopyaları) siler; yalnızca oturum anahtarı kalır.
 * Açılışta bir kez çağrılır.
 */
export function cleanupLegacyData(): Promise<number> {
  return clearStaleData({ store: deviceStore, allKeys: () => Storage.getAllKeysAsync(), removeFiles: removeOldFiles });
}
