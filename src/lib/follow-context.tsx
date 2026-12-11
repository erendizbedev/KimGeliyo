import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { useAuth } from '@/lib/auth';
import { followService } from '@/lib/kimgeliyo-backend';
import { DEMO_ACCOUNT_USERNAME } from '@/lib/kimgeliyo-service';
import {
  canSeeProfileDetails,
  demoProfileMeta,
  ownCounts,
  personCounts,
  type FollowCounts,
  type ProfilePrivacy,
} from '@/lib/follow-service';

type PersonView = {
  iFollow: boolean;
  followsMe: boolean;
  privacy: ProfilePrivacy;
  /** false ise yalnızca ad, fotoğraf ve takip butonu gösterilir */
  canSeeDetails: boolean;
  counts: FollowCounts;
  bio: string | null;
};

type State = {
  following: string[];
  myPrivacy: ProfilePrivacy;
  myCounts: FollowCounts;
  toggleFollow: (targetId: string) => Promise<void>;
  setMyPrivacy: (p: ProfilePrivacy) => Promise<void>;
  person: (targetId: string) => PersonView;
};

const Ctx = createContext<State | null>(null);

/** Giriş yapan kullanıcının takip listesi ve profil gizliliği. */
export function FollowProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const userId = session?.userId ?? null;
  const isDemo = session?.username === DEMO_ACCOUNT_USERNAME;
  const [data, setData] = useState<{ userId: string | null; following: string[]; privacy: ProfilePrivacy }>({
    userId: null,
    following: [],
    privacy: 'public',
  });

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    Promise.all([followService.listFollowing(userId), followService.getPrivacy(userId)])
      .then(([following, privacy]) => {
        if (alive) setData({ userId, following, privacy });
      })
      .catch(() => {
        if (alive) setData({ userId, following: [], privacy: 'public' });
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  const toggleFollow = useCallback(
    async (targetId: string) => {
      if (!userId) return;
      const now = await followService.toggleFollow(userId, targetId);
      setData((d) => ({
        ...d,
        following: now ? [...d.following.filter((x) => x !== targetId), targetId] : d.following.filter((x) => x !== targetId),
      }));
    },
    [userId],
  );

  const setMyPrivacy = useCallback(
    async (p: ProfilePrivacy) => {
      if (!userId) return;
      const privacy = await followService.setPrivacy(userId, p);
      setData((d) => ({ ...d, privacy }));
    },
    [userId],
  );

  const current = data.userId === userId;
  const following = useMemo(() => (current ? data.following : []), [current, data.following]);
  const myPrivacy: ProfilePrivacy = current ? data.privacy : 'public';

  const value = useMemo<State>(
    () => ({
      following,
      myPrivacy,
      myCounts: ownCounts(following, isDemo),
      toggleFollow,
      setMyPrivacy,
      person: (targetId) => {
        const meta = demoProfileMeta(targetId);
        const privacy = meta?.privacy ?? 'public';
        const iFollow = following.includes(targetId);
        const followsMe = isDemo && !!meta?.followsDemoAccount;
        return {
          iFollow,
          followsMe,
          privacy,
          canSeeDetails: canSeeProfileDetails(userId ?? '', targetId, privacy, iFollow),
          counts: personCounts(targetId, iFollow, followsMe),
          bio: meta?.bio ?? null,
        };
      },
    }),
    [following, myPrivacy, isDemo, toggleFollow, setMyPrivacy, userId],
  );
  return <Ctx value={value}>{children}</Ctx>;
}

export function useFollow(): State {
  const v = use(Ctx);
  if (!v) throw new Error('useFollow, FollowProvider içinde kullanılmalı.');
  return v;
}
