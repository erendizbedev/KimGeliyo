import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytes, randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';

import { API_BASE_URL, API_TIMEOUT_MS } from '@/lib/api-config';
import type { AuthService } from '@/lib/auth-service';
import { createLocalAuthService, type KeyValueStore } from '@/lib/local-auth-service';
import { bytesToHex } from '@/lib/password';
import { createRemoteAuthService } from '@/lib/remote-auth-service';

/**
 * Uygulamanın kullandığı kimlik doğrulama: Kim Geliyo? sunucusu (api.kimgeliyo.com).
 * Telefondaki eski yerel hesaplar yalnızca ilk girişte sunucuya taşınmak için okunur.
 * Not: Modül yüklenirken tarayıcı/cihaz globallerine dokunulmaz (derlemede Node'da da yüklenir).
 */
const store: KeyValueStore = {
  getItem: (k) => Storage.getItemAsync(k),
  setItem: (k, v) => Storage.setItemAsync(k, v),
  removeItem: async (k) => {
    await Storage.removeItemAsync(k);
  },
};

async function persistAvatar(userId: string, sourceUri: string) {
  const dir = new Directory(Paths.document, 'avatars', userId);
  dir.create({ intermediates: true, idempotent: true });
  const target = new File(dir, `avatar-${Date.now()}.jpg`);
  await new File(sourceUri).copy(target);
  return target.uri;
}

async function removeAvatar(uri: string) {
  const file = new File(uri);
  if (file.exists) file.delete();
}

const legacy = createLocalAuthService({
  store,
  sha256: (data) => digestStringAsync(CryptoDigestAlgorithm.SHA256, data),
  newId: () => randomUUID(),
  newSalt: () => bytesToHex(getRandomBytes(16)),
  persistAvatar,
  removeAvatar,
});

export const authService: AuthService = createRemoteAuthService({
  baseUrl: API_BASE_URL,
  timeoutMs: API_TIMEOUT_MS,
  store,
  fetch: (input, init) => fetch(input, init),
  legacy,
  persistAvatar,
  removeAvatar,
});
