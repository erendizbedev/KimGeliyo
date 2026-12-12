/**
 * Telefonda tutulan TEK şey: sunucu oturum anahtarı (token). Kişiler, etkinlikler, bildirimler,
 * Premium, profil fotoğrafı ve ayarlar Kim Geliyo? sunucusundadır (api/API.md).
 */

/** Anahtar-değer deposu (uygulamada expo-sqlite/kv-store, testlerde Map). */
export type KeyValueStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

/** Oturum anahtarının telefondaki yeri (eski sürümlerle aynı ad: güncellemede oturum kapanmaz). */
export const TOKEN_KEY = 'kimgeliyo.remote.token';

/** Depoda oturum anahtarı dışında kalan (eski sürümlerden) anahtarlar: hepsi silinir. */
export function staleKeys(keys: readonly string[]): string[] {
  return keys.filter((k) => k !== TOKEN_KEY);
}

export type CleanupDeps = {
  store: KeyValueStore;
  /** Depodaki bütün anahtarlar. */
  allKeys: () => Promise<string[]>;
  /** Eski sürümlerin telefona kopyaladığı profil fotoğrafları vb. (isteğe bağlı). */
  removeFiles?: () => Promise<void>;
};

/**
 * Güncellemeden sonra eski yerel verileri temizler: eski hesaplar, etkinlikler, arkadaşlar,
 * Premium sayacı, profil önbelleği, ses tercihi… Yalnızca oturum anahtarı kalır.
 * Her açılışta çalışır; temizlenecek bir şey yoksa bir şey yapmaz. Hata uygulamayı durdurmaz.
 */
export async function clearStaleData(deps: CleanupDeps): Promise<number> {
  let removed = 0;
  try {
    for (const key of staleKeys(await deps.allKeys())) {
      try {
        await deps.store.removeItem(key);
        removed++;
      } catch {
        // Silinemeyen anahtar bir sonraki açılışta tekrar denenir.
      }
    }
  } catch {
    // Anahtarlar okunamadı: bir sonraki açılışta tekrar denenir.
  }
  await deps.removeFiles?.().catch(() => undefined);
  return removed;
}

// ——— Oturum düştü (sunucu 401) ———

const expiredListeners = new Set<() => void>();

/** Sunucu oturum anahtarını reddetti: dinleyenler (AuthProvider) oturumu kapatır. */
export function notifySessionExpired(): void {
  expiredListeners.forEach((f) => f());
}

export function onSessionExpired(f: () => void): () => void {
  expiredListeners.add(f);
  return () => {
    expiredListeners.delete(f);
  };
}
