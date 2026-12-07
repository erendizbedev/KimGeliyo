import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytes, randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';

import type { AuthService } from '@/lib/auth-service';
import { createLocalAuthService } from '@/lib/local-auth-service';
import { bytesToHex } from '@/lib/password';

/**
 * Uygulamanın kullandığı kimlik doğrulama uygulaması: şimdilik cihaz üzerinde yerel hesap.
 * Gerçek arka uca geçerken yalnızca bu dosya değişir.
 * Not: Modül yüklenirken tarayıcı/cihaz globallerine dokunulmaz (derlemede Node'da da yüklenir).
 */
export const authService: AuthService = createLocalAuthService({
  store: {
    getItem: (k) => Storage.getItemAsync(k),
    setItem: (k, v) => Storage.setItemAsync(k, v),
    removeItem: async (k) => {
      await Storage.removeItemAsync(k);
    },
  },
  sha256: (data) => digestStringAsync(CryptoDigestAlgorithm.SHA256, data),
  newId: () => randomUUID(),
  newSalt: () => bytesToHex(getRandomBytes(16)),
  async persistAvatar(userId, sourceUri) {
    const dir = new Directory(Paths.document, 'avatars', userId);
    dir.create({ intermediates: true, idempotent: true });
    const target = new File(dir, `avatar-${Date.now()}.jpg`);
    await new File(sourceUri).copy(target);
    return target.uri;
  },
  async removeAvatar(uri) {
    const file = new File(uri);
    if (file.exists) file.delete();
  },
});
