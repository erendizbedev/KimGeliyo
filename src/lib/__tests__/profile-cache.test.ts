import { beforeAll, beforeEach, describe, expect, it } from '@jest/globals';

import { readCachedProfile, writeCachedProfile, type Profile } from '@/lib/profile-cache';

const store = new Map<string, string>();
const fakeStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

beforeAll(() => {
  (globalThis as { localStorage?: unknown }).localStorage = fakeStorage;
});
beforeEach(() => store.clear());

const profile: Profile = { id: 'u1', full_name: 'Fambo', username: 'fambo', avatar_url: null };

describe('profil önbelleği', () => {
  it('yazılanı geri okur', () => {
    writeCachedProfile('u1', profile);
    expect(readCachedProfile('u1')).toEqual(profile);
  });
  it('başka kullanıcının kaydını döndürmez', () => {
    writeCachedProfile('u1', profile);
    expect(readCachedProfile('u2')).toBeNull();
  });
  it('null yazınca siler', () => {
    writeCachedProfile('u1', profile);
    writeCachedProfile('u1', null);
    expect(readCachedProfile('u1')).toBeNull();
  });
  it('bozuk veride çökmez', () => {
    store.set('kimgeliyo.profile.u1', '{bozuk');
    expect(readCachedProfile('u1')).toBeNull();
  });
});
