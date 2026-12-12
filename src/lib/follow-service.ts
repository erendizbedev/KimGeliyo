import { DEMO_FRIENDS } from '@/lib/demo-friends';
import type { KeyValueStore } from '@/lib/local-auth-service';

/** Profil görünürlüğü: kullanıcı kendi profil ayarlarından seçer. */
export type ProfilePrivacy = 'public' | 'followers' | 'private';

export const PRIVACY_LEVELS: readonly ProfilePrivacy[] = ['public', 'followers', 'private'];

export const PRIVACY_LABELS: Record<ProfilePrivacy, string> = {
  public: 'Herkese açık',
  followers: 'Takipçiler',
  private: 'Gizli',
};

/** Ayarlar ekranında seçimin altında yazan açıklama. */
export const PRIVACY_HINTS: Record<ProfilePrivacy, string> = {
  public: 'Herkes profilini, hakkında yazını, sosyal puanını ve etkinlik geçmişini görebilir.',
  followers:
    'Takipçilerin her şeyi görür. Diğerleri yalnızca adını, fotoğrafını ve Takip et butonunu görür.',
  private:
    'Başkaları yalnızca adını, fotoğrafını ve Takip et butonunu görür. Hakkında yazın, sosyal puanın, rozetlerin ve etkinlik geçmişin gizli kalır.',
};

function parsePrivacy(raw: string | null): ProfilePrivacy {
  return raw === 'private' || raw === 'followers' ? raw : 'public';
}

/**
 * Gizlilik kuralı (tek yerde):
 * - Kendi profilini her zaman tam görürsün.
 * - Herkese açık profilde herkes her şeyi görür.
 * - "Takipçiler" seçiliyse yalnızca profil sahibini takip edenler her şeyi görür; diğerleri gizli profil gibi görür.
 * - Gizli profilde başkaları yalnızca ad, fotoğraf ve "Takip et" butonunu görür;
 *   kullanıcı adı, şehir, hakkında yazısı (bio), takipçi/takip sayıları, sosyal puan, rozetler ve etkinlik geçmişi gizlidir.
 *   Takip bir istektir (people-service.ts): karşı taraf kabul edince takip başlar. Gizli profili
 *   kabul edilmiş takip de açmaz. Sunucu aynı kuralı uygular (can_see_details).
 */
export function canSeeProfileDetails(
  viewerId: string,
  ownerId: string,
  privacy: ProfilePrivacy,
  viewerFollowsOwner = false,
): boolean {
  if (viewerId === ownerId) return true;
  if (privacy === 'followers') return viewerFollowsOwner;
  return privacy === 'public';
}

export type FollowCounts = { followers: number; following: number };

/** Demo kişinin sabit bilgileri (sunucu yok; her açılışta aynı çıkar). */
export type DemoProfileMeta = {
  privacy: ProfilePrivacy;
  /** Bu kişinin seni takip edip etmediği (yalnızca deneme hesabı için) */
  followsDemoAccount: boolean;
  /** Kullanıcının takibi hariç takipçi / takip sayısı */
  base: FollowCounts;
  /** Kısa tanıtım yazısı (bazı demo kişilerde var) */
  bio: string | null;
};

const DEMO_BIOS = [
  'Kahve, kitap, uzun yürüyüşler ☕',
  'Hafta sonu maç, hafta içi kod.',
  'Söz verdiysem gelirim. 🚪',
  'Konser kaçırmam 🎸',
  'Yeni yerler, yeni tatlar.',
];

const DEMO_IDS = new Set(DEMO_FRIENDS.map((f) => f.id));

export function demoProfileMeta(friendId: string): DemoProfileMeta | null {
  if (!DEMO_IDS.has(friendId)) return null;
  const n = Number(friendId.replace('demo-', ''));
  return {
    // Her 5. kişi gizli profil (demo-05, demo-10, …)
    privacy: n % 5 === 0 ? 'private' : 'public',
    // Tek sıradakiler deneme hesabını takip ediyor
    followsDemoAccount: n % 2 === 1,
    base: { followers: 40 + ((n * 37) % 260), following: 25 + ((n * 53) % 180) },
    bio: n % 3 === 0 ? null : DEMO_BIOS[n % DEMO_BIOS.length],
  };
}

export interface FollowService {
  /** Kullanıcının takip ettiği kişilerin kimlikleri. */
  listFollowing(userId: string): Promise<string[]>;
  /** Takip et / bırak. Yeni durumu döner (true = takipte). */
  toggleFollow(userId: string, targetId: string): Promise<boolean>;
  getPrivacy(userId: string): Promise<ProfilePrivacy>;
  setPrivacy(userId: string, privacy: ProfilePrivacy): Promise<ProfilePrivacy>;
}

const followingKey = (u: string) => `kimgeliyo.following.${u}`;
const privacyKey = (u: string) => `kimgeliyo.privacy.${u}`;

function parseIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function createFollowService(store: KeyValueStore): FollowService {
  // Art arda basışlarda yazmalar sırayla yapılır (kayıp olmasın).
  let queue: Promise<unknown> = Promise.resolve();
  function exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = queue.then(fn, fn);
    queue = run.catch(() => undefined);
    return run;
  }

  return {
    async listFollowing(userId) {
      return parseIds(await store.getItem(followingKey(userId)));
    },

    toggleFollow(userId, targetId) {
      return exclusive(async () => {
        if (userId === targetId) throw new Error('Kendini takip edemezsin.');
        const ids = parseIds(await store.getItem(followingKey(userId)));
        const i = ids.indexOf(targetId);
        if (i >= 0) ids.splice(i, 1);
        else ids.push(targetId);
        await store.setItem(followingKey(userId), JSON.stringify(ids));
        return i < 0;
      });
    },

    async getPrivacy(userId) {
      return parsePrivacy(await store.getItem(privacyKey(userId)));
    },

    setPrivacy(userId, privacy) {
      return exclusive(async () => {
        await store.setItem(privacyKey(userId), privacy);
        return privacy;
      });
    },
  };
}

/** Kullanıcının kendi takipçi / takip sayısı. */
export function ownCounts(following: readonly string[], isDemoAccount: boolean): FollowCounts {
  const followers = isDemoAccount ? DEMO_FRIENDS.filter((f) => demoProfileMeta(f.id)?.followsDemoAccount).length : 0;
  return { followers, following: following.length };
}

/** Başka bir kişinin sayıları: demo taban + kullanıcının takibi. */
export function personCounts(targetId: string, iFollow: boolean, followsMe: boolean): FollowCounts {
  const base = demoProfileMeta(targetId)?.base ?? { followers: 0, following: 0 };
  return { followers: base.followers + (iFollow ? 1 : 0), following: base.following + (followsMe ? 1 : 0) };
}
