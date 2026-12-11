import { describe, expect, it } from '@jest/globals';

import { DEMO_FRIENDS } from '@/lib/demo-friends';
import {
  canSeeProfileDetails,
  createFollowService,
  demoProfileMeta,
  ownCounts,
  personCounts,
} from '@/lib/follow-service';
import type { KeyValueStore } from '@/lib/local-auth-service';

function memoryStore(data = new Map<string, string>()): KeyValueStore {
  return {
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      data.set(k, v);
    },
    removeItem: async (k) => {
      data.delete(k);
    },
  };
}

describe('takip', () => {
  it('takip et, tekrar basınca bırak', async () => {
    const s = createFollowService(memoryStore());
    expect(await s.listFollowing('u1')).toEqual([]);
    expect(await s.toggleFollow('u1', 'demo-01')).toBe(true);
    expect(await s.toggleFollow('u1', 'demo-02')).toBe(true);
    expect(await s.listFollowing('u1')).toEqual(['demo-01', 'demo-02']);
    expect(await s.toggleFollow('u1', 'demo-01')).toBe(false);
    expect(await s.listFollowing('u1')).toEqual(['demo-02']);
    // Başka kullanıcının listesi ayrı
    expect(await s.listFollowing('u2')).toEqual([]);
  });

  it('art arda basışlar kaybolmaz', async () => {
    const s = createFollowService(memoryStore());
    await Promise.all(['demo-01', 'demo-02', 'demo-03'].map((id) => s.toggleFollow('u1', id)));
    expect((await s.listFollowing('u1')).sort()).toEqual(['demo-01', 'demo-02', 'demo-03']);
  });

  it('kendini takip edemez', async () => {
    const s = createFollowService(memoryStore());
    await expect(s.toggleFollow('u1', 'u1')).rejects.toThrow('Kendini takip edemezsin.');
  });

  it('bozuk kayıt boş liste sayılır', async () => {
    const s = createFollowService(memoryStore(new Map([['kimgeliyo.following.u1', '{bozuk']])));
    expect(await s.listFollowing('u1')).toEqual([]);
  });

  it('sayılar: takip edince karşı tarafın takipçisi 1 artar', () => {
    const base = demoProfileMeta('demo-01')!.base;
    expect(personCounts('demo-01', false, false)).toEqual(base);
    expect(personCounts('demo-01', true, true)).toEqual({ followers: base.followers + 1, following: base.following + 1 });
    expect(ownCounts(['demo-01', 'demo-02'], false)).toEqual({ followers: 0, following: 2 });
    expect(ownCounts([], true).followers).toBe(13); // tek sıradaki 13 demo kişi deneme hesabını takip ediyor
  });
});

describe('profil gizliliği', () => {
  it('varsayılan herkese açık; seçim kaydedilir', async () => {
    const s = createFollowService(memoryStore());
    expect(await s.getPrivacy('u1')).toBe('public');
    await s.setPrivacy('u1', 'private');
    expect(await s.getPrivacy('u1')).toBe('private');
    expect(await s.getPrivacy('u2')).toBe('public');
    await s.setPrivacy('u1', 'followers');
    expect(await s.getPrivacy('u1')).toBe('followers');
    await s.setPrivacy('u1', 'public');
    expect(await s.getPrivacy('u1')).toBe('public');
  });

  it('gizli profili başkaları göremez, sahibi görür', () => {
    expect(canSeeProfileDetails('a', 'b', 'public')).toBe(true);
    expect(canSeeProfileDetails('a', 'b', 'private')).toBe(false);
    expect(canSeeProfileDetails('b', 'b', 'private')).toBe(true);
    // Takipçiler: yalnızca takip eden görür; gizli profili takip etmek açmaz.
    expect(canSeeProfileDetails('a', 'b', 'followers', true)).toBe(true);
    expect(canSeeProfileDetails('a', 'b', 'followers', false)).toBe(false);
    expect(canSeeProfileDetails('a', 'b', 'followers')).toBe(false);
    expect(canSeeProfileDetails('b', 'b', 'followers')).toBe(true);
    expect(canSeeProfileDetails('a', 'b', 'private', true)).toBe(false);
  });

  it('demo: her 5. kişi gizli, diğerleri açık', () => {
    const priv = DEMO_FRIENDS.filter((f) => demoProfileMeta(f.id)?.privacy === 'private').map((f) => f.id);
    expect(priv).toEqual(['demo-05', 'demo-10', 'demo-15', 'demo-20', 'demo-25']);
    expect(demoProfileMeta('yok')).toBeNull();
    expect(demoProfileMeta('demo-01')?.bio).toBeTruthy();
    expect(demoProfileMeta('demo-03')?.bio).toBeNull();
  });
});
