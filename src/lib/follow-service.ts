/**
 * Profil gizliliği kuralları (arayüzden bağımsız). Takip, istek ve gizlilik SUNUCUDA tutulur
 * (people-service.ts, api/API.md); burada yalnızca etiketler ve aynı kuralın arayüz kopyası var.
 */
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
