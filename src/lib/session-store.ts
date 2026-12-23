/**
 * Telefonda tutulan: sunucu oturum anahtarı (token) ve "Bildirimleri aç" kartının kapatıldığı bilgisi. Kişiler, etkinlikler, bildirimler,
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

/** Ana sayfadaki "Bildirimleri aç" kartı kapatıldı mı ("1"). Küçük bir telefon tercihi; açılışta silinmez. */
export const BILDIRIM_KARTI_KEY = 'kimgeliyo.bildirim-karti.kapali';

/** Erişilebilirlik tercihi (yazı boyutu, yüksek kontrast; JSON). Telefona özgü; açılışta silinmez. Bkz. src/lib/erisilebilirlik.ts. */
export const ERISILEBILIRLIK_KEY = 'kimgeliyo.erisilebilirlik';

/** "Titreşim" ayarı ("0" = kapalı). Telefona özgü; açılışta silinmez. Bkz. src/lib/titresim.ts. */
export const TITRESIM_KEY = 'kimgeliyo.titresim';

/** Açılış temizliğinde kalan anahtarlar. */
const KALAN_ANAHTARLAR: readonly string[] = [TOKEN_KEY, BILDIRIM_KARTI_KEY, ERISILEBILIRLIK_KEY, TITRESIM_KEY];

/** Depoda oturum anahtarı (ve bildirim kartı, erişilebilirlik ve titreşim tercihi) dışında kalan (eski sürümlerden) anahtarlar: hepsi silinir. */
export function staleKeys(keys: readonly string[]): string[] {
  return keys.filter((k) => !KALAN_ANAHTARLAR.includes(k));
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
