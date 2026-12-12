import { describe, expect, it } from '@jest/globals';

import { canSeeProfileDetails, PRIVACY_HINTS, PRIVACY_LABELS, PRIVACY_LEVELS } from '@/lib/follow-service';

describe('profil gizliliği (kural değişmedi; sunucu da can_see_details ile uygular)', () => {
  it('üç seçenek, Türkçe ad ve açıklamalarıyla', () => {
    expect(PRIVACY_LEVELS).toEqual(['public', 'followers', 'private']);
    for (const p of PRIVACY_LEVELS) {
      expect(PRIVACY_LABELS[p].length).toBeGreaterThan(3);
      expect(PRIVACY_HINTS[p].length).toBeGreaterThan(10);
    }
  });

  it('gizli profili başkaları göremez, sahibi görür', () => {
    expect(canSeeProfileDetails('a', 'b', 'public')).toBe(true);
    expect(canSeeProfileDetails('a', 'b', 'private')).toBe(false);
    expect(canSeeProfileDetails('b', 'b', 'private')).toBe(true);
    // Takipçiler: yalnızca takip eden görür
    expect(canSeeProfileDetails('a', 'b', 'followers', true)).toBe(true);
    expect(canSeeProfileDetails('a', 'b', 'followers', false)).toBe(false);
    expect(canSeeProfileDetails('a', 'b', 'followers')).toBe(false);
    expect(canSeeProfileDetails('b', 'b', 'followers')).toBe(true);
    expect(canSeeProfileDetails('a', 'b', 'private', true)).toBe(false);
  });
});
