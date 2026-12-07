export type Profile = {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  /** Doğum tarihi "YYYY-AA-GG"; girilmemişse null/yok. Burç bundan hesaplanır. */
  birth_date?: string | null;
  /** Kısa tanıtım yazısı (en fazla BIO_MAX karakter) */
  bio?: string | null;
};

const key = (userId: string) => `kimgeliyo.profile.${userId}`;

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Cihazda saklanan son profil (çevrimdışı açılış için). Bozuk veri yok sayılır. */
export function readCachedProfile(userId: string): Profile | null {
  try {
    const raw = storage()?.getItem(key(userId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      (parsed as Profile).id === userId
    ) {
      return parsed as Profile;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeCachedProfile(userId: string, profile: Profile | null): void {
  try {
    const s = storage();
    if (!s) return;
    if (profile) s.setItem(key(userId), JSON.stringify(profile));
    else s.removeItem(key(userId));
  } catch {
    // Önbellek yazılamazsa uygulama yine çalışır.
  }
}
