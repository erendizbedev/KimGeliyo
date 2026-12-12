import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { followService, peopleService } from '@/lib/kimgeliyo-backend';
import { isDemoAccount } from '@/lib/kimgeliyo-service';
import {
  canSeeProfileDetails,
  demoProfileMeta,
  ownCounts,
  personCounts,
  type FollowCounts,
  type ProfilePrivacy,
} from '@/lib/follow-service';
import {
  followActionFor,
  withFollowStatus,
  type AppNotification,
  type FollowRequest,
  type FollowStatus,
  type PersonSummary,
  type PersonView as ServerPerson,
} from '@/lib/people-service';

/** Bir kişinin takip görünümü (demo arkadaş ya da sunucudaki üye). */
export type FollowPersonView = {
  status: FollowStatus;
  iFollow: boolean;
  followsMe: boolean;
  privacy: ProfilePrivacy;
  /** false ise yalnızca ad, fotoğraf ve takip butonu gösterilir */
  canSeeDetails: boolean;
  counts: FollowCounts;
  bio: string | null;
};

export type ListStatus = 'idle' | 'loading' | 'ready' | 'error';

type State = {
  /** Takip ettiğin kişilerin kimlikleri (kabul edilmiş takipler + deneme hesabının demo takipleri). */
  following: string[];
  myPrivacy: ProfilePrivacy;
  myCounts: FollowCounts;
  /** Takip butonu: demo kişide yerel; sunucudaki üyede istek gönder / isteği geri al / takibi bırak. */
  toggleFollow: (targetId: string) => Promise<void>;
  setMyPrivacy: (p: ProfilePrivacy) => Promise<void>;
  person: (targetId: string) => FollowPersonView;
  /** Sunucudan bilinen üye (arama, listeler ya da profil açılınca). */
  serverPerson: (id: string) => (PersonSummary & Partial<ServerPerson>) | undefined;
  /** Üyenin profilini sunucudan yükler. */
  loadPerson: (id: string) => Promise<ServerPerson>;
  /** Arama sonuçlarını hatırlar (takip durumu ekranlar arasında aynı kalsın). */
  rememberPeople: (list: readonly PersonSummary[]) => void;
  followingPeople: PersonSummary[];
  followers: PersonSummary[];
  /** Sana gelen, bekleyen takip istekleri. */
  requests: FollowRequest[];
  notifications: AppNotification[];
  unread: number;
  listStatus: ListStatus;
  listError: string;
  /** Takip listeleri, gelen istekler ve bildirimler. */
  refresh: () => Promise<void>;
  /** Yalnızca bildirimler ve gelen istekler (zil rozeti için). Hata olursa Türkçe metni döner, yoksa ''. */
  refreshNotifications: () => Promise<string>;
  markNotificationsRead: () => Promise<void>;
  acceptRequest: (requesterId: string) => Promise<void>;
  rejectRequest: (requesterId: string) => Promise<void>;
  removeFollower: (id: string) => Promise<void>;
};

type Server = {
  userId: string | null;
  people: Record<string, PersonSummary & Partial<ServerPerson>>;
  following: PersonSummary[];
  followers: PersonSummary[];
  requests: FollowRequest[];
  notifications: AppNotification[];
  unread: number;
  listStatus: ListStatus;
  listError: string;
};

const emptyServer = (userId: string | null): Server => ({
  userId,
  people: {},
  following: [],
  followers: [],
  requests: [],
  notifications: [],
  unread: 0,
  listStatus: 'idle',
  listError: '',
});

function remember(people: Server['people'], list: readonly PersonSummary[]): Server['people'] {
  if (!list.length) return people;
  const next = { ...people };
  for (const p of list) next[p.id] = { ...next[p.id], ...p };
  return next;
}

const Ctx = createContext<State | null>(null);

/**
 * Giriş yapan kullanıcının takipleri, gelen istekleri, bildirimleri ve profil gizliliği.
 * Gerçek takip ve gizlilik sunucuda (peopleService). Deneme hesabının (fambo) demo
 * arkadaşları yalnızca telefonda yaşar; onları takip etmek eskisi gibi yereldir.
 */
export function FollowProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const userId = session?.userId ?? null;
  const isDemo = isDemoAccount(session?.username);
  const current = useRef<string | null>(userId);
  // İlk effect: geç gelen sunucu cevapları yalnızca hâlâ aynı kullanıcı açıksa yazılır.
  useEffect(() => {
    current.current = userId;
  }, [userId]);

  const [local, setLocal] = useState<{ userId: string | null; following: string[]; privacy: ProfilePrivacy }>({
    userId: null,
    following: [],
    privacy: 'public',
  });
  const [server, setServer] = useState<Server>(() => emptyServer(null));

  /** Yalnızca hâlâ aynı kullanıcı açıksa yazar (çıkış/geçişte eski cevap karışmasın). */
  const patchServer = useCallback((uid: string, fn: (s: Server) => Server) => {
    if (current.current !== uid) return;
    setServer((s) => fn(s.userId === uid ? s : emptyServer(uid)));
  }, []);

  // Açılış: yerel demo takipleri + gizlilik (sunucu; olmazsa telefondaki son kopya).
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    (async () => {
      const following = await followService.listFollowing(userId).catch(() => [] as string[]);
      let privacy: ProfilePrivacy;
      try {
        privacy = await peopleService.getPrivacy();
        await followService.setPrivacy(userId, privacy).catch(() => undefined);
      } catch {
        privacy = await followService.getPrivacy(userId).catch(() => 'public' as const);
      }
      if (alive) setLocal({ userId, following, privacy });
    })();
    return () => {
      alive = false;
    };
  }, [userId]);

  const refreshNotifications = useCallback(async () => {
    const uid = current.current;
    if (!uid) return '';
    try {
      const [n, requests] = await Promise.all([peopleService.listNotifications(), peopleService.listFollowRequests()]);
      patchServer(uid, (s) => ({
        ...s,
        notifications: n.notifications,
        unread: n.unread,
        requests,
        people: remember(s.people, [...requests, ...n.notifications.flatMap((x) => (x.user ? [x.user] : []))]),
      }));
      return '';
    } catch (e) {
      // Zil rozeti sessiz kalır; bildirim ekranı bu metni gösterir.
      return errorToMessage(e, 'Bildirimler yüklenemedi.');
    }
  }, [patchServer]);

  const refresh = useCallback(async () => {
    const uid = current.current;
    if (!uid) return;
    patchServer(uid, (s) => ({ ...s, listStatus: 'loading', listError: '' }));
    try {
      const [following, followers, requests, n] = await Promise.all([
        peopleService.listFollowing(),
        peopleService.listFollowers(),
        peopleService.listFollowRequests(),
        peopleService.listNotifications(),
      ]);
      patchServer(uid, (s) => ({
        ...s,
        following,
        followers,
        requests,
        notifications: n.notifications,
        unread: n.unread,
        people: remember(s.people, [...following, ...followers, ...requests]),
        listStatus: 'ready',
        listError: '',
      }));
    } catch (e) {
      patchServer(uid, (s) => ({ ...s, listStatus: 'error', listError: errorToMessage(e, 'Liste yüklenemedi.') }));
    }
  }, [patchServer]);

  // Oturum açılınca bir kez; uygulama öne gelince bildirimler ve istekler yenilenir (arka planda sorgu yok).
  useEffect(() => {
    if (!userId) return;
    refresh();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') refreshNotifications();
    });
    return () => sub.remove();
  }, [userId, refresh, refreshNotifications]);

  const setStatus = useCallback(
    (uid: string, id: string, status: FollowStatus) => {
      patchServer(uid, (s) => {
        const known = s.people[id];
        const people = known ? { ...s.people, [id]: withFollowStatus(known, status, uid) } : s.people;
        const updated = people[id];
        const following =
          status === 'following'
            ? updated && !s.following.some((p) => p.id === id)
              ? [...s.following, updated]
              : s.following.map((p) => (p.id === id && updated ? updated : p))
            : s.following.filter((p) => p.id !== id);
        return { ...s, people, following };
      });
    },
    [patchServer],
  );

  const loadPerson = useCallback(
    async (id: string) => {
      const uid = current.current;
      const p = await peopleService.getPerson(id);
      if (uid) patchServer(uid, (s) => ({ ...s, people: { ...s.people, [id]: p } }));
      return p;
    },
    [patchServer],
  );

  const toggleFollow = useCallback(
    async (targetId: string) => {
      if (!userId) return;
      if (demoProfileMeta(targetId)) {
        const now = await followService.toggleFollow(userId, targetId);
        setLocal((d) => ({
          ...d,
          following: now ? [...d.following.filter((x) => x !== targetId), targetId] : d.following.filter((x) => x !== targetId),
        }));
        return;
      }
      const known = server.userId === userId ? server.people[targetId] : undefined;
      const action = followActionFor(known?.follow_status ?? 'none');
      const status = action === 'follow' ? await peopleService.follow(targetId) : await peopleService.unfollow(targetId);
      setStatus(userId, targetId, status);
      // Profil açıksa (ya da kişi henüz bilinmiyorsa) sayılar ve görünürlük sunucudan tazelenir.
      if (!known || 'followers_count' in known) loadPerson(targetId).catch(() => undefined);
    },
    [userId, server, setStatus, loadPerson],
  );

  const setMyPrivacy = useCallback(
    async (p: ProfilePrivacy) => {
      if (!userId) return;
      const privacy = await peopleService.setPrivacy(p);
      await followService.setPrivacy(userId, privacy).catch(() => undefined);
      setLocal((d) => ({ ...d, privacy }));
    },
    [userId],
  );

  const rememberPeople = useCallback(
    (list: readonly PersonSummary[]) => {
      if (userId) patchServer(userId, (s) => ({ ...s, people: remember(s.people, list) }));
    },
    [userId, patchServer],
  );

  const markNotificationsRead = useCallback(async () => {
    const uid = current.current;
    if (!uid) return;
    await peopleService.markNotificationsRead();
    // Rozet sıfırlanır; satırlar bu açılışta "yeni" olarak işaretli kalır, sonraki yenilemede okunmuş gelir.
    patchServer(uid, (s) => ({ ...s, unread: 0 }));
  }, [patchServer]);

  const answerRequest = useCallback(
    async (requesterId: string, accept: boolean) => {
      const uid = current.current;
      if (!uid) return;
      if (accept) await peopleService.acceptRequest(requesterId);
      else await peopleService.rejectRequest(requesterId);
      patchServer(uid, (s) => {
        const req = s.requests.find((r) => r.id === requesterId);
        const followers =
          accept && req && !s.followers.some((f) => f.id === requesterId) ? [...s.followers, { ...req, follows_me: true }] : s.followers;
        const people = s.people[requesterId] ? { ...s.people, [requesterId]: { ...s.people[requesterId], follows_me: accept } } : s.people;
        return { ...s, followers, people, requests: s.requests.filter((r) => r.id !== requesterId) };
      });
    },
    [patchServer],
  );

  const acceptRequest = useCallback((id: string) => answerRequest(id, true), [answerRequest]);
  const rejectRequest = useCallback((id: string) => answerRequest(id, false), [answerRequest]);

  const removeFollower = useCallback(
    async (id: string) => {
      const uid = current.current;
      if (!uid) return;
      await peopleService.removeFollower(id);
      patchServer(uid, (s) => ({
        ...s,
        followers: s.followers.filter((f) => f.id !== id),
        people: s.people[id] ? { ...s.people, [id]: { ...s.people[id], follows_me: false } } : s.people,
      }));
    },
    [patchServer],
  );

  const localCurrent = local.userId === userId;
  const localFollowing = useMemo(() => (localCurrent ? local.following.filter((id) => !!demoProfileMeta(id)) : []), [localCurrent, local.following]);
  const myPrivacy: ProfilePrivacy = localCurrent ? local.privacy : 'public';
  const srv = useMemo(() => (server.userId === userId ? server : emptyServer(userId)), [server, userId]);

  const value = useMemo<State>(() => {
    const following = [...localFollowing, ...srv.following.map((p) => p.id)];
    const demoCounts = ownCounts(localFollowing, isDemo);
    return {
      following,
      myPrivacy,
      myCounts: { followers: demoCounts.followers + srv.followers.length, following: following.length },
      toggleFollow,
      setMyPrivacy,
      person: (targetId) => {
        const meta = demoProfileMeta(targetId);
        const remote = meta ? undefined : srv.people[targetId];
        if (remote) {
          const status = remote.follow_status;
          return {
            status,
            iFollow: status === 'following',
            followsMe: remote.follows_me,
            privacy: remote.privacy,
            canSeeDetails: remote.can_see_details,
            counts: { followers: remote.followers_count ?? 0, following: remote.following_count ?? 0 },
            bio: remote.bio ?? null,
          };
        }
        const privacy = meta?.privacy ?? 'public';
        const iFollow = localFollowing.includes(targetId);
        const followsMe = isDemo && !!meta?.followsDemoAccount;
        return {
          status: iFollow ? 'following' : 'none',
          iFollow,
          followsMe,
          privacy,
          canSeeDetails: canSeeProfileDetails(userId ?? '', targetId, privacy, iFollow),
          counts: personCounts(targetId, iFollow, followsMe),
          bio: meta?.bio ?? null,
        };
      },
      serverPerson: (id) => srv.people[id],
      loadPerson,
      rememberPeople,
      followingPeople: srv.following,
      followers: srv.followers,
      requests: srv.requests,
      notifications: srv.notifications,
      unread: srv.unread,
      listStatus: srv.listStatus,
      listError: srv.listError,
      refresh,
      refreshNotifications,
      markNotificationsRead,
      acceptRequest,
      rejectRequest,
      removeFollower,
    };
  }, [
    localFollowing,
    srv,
    isDemo,
    myPrivacy,
    toggleFollow,
    setMyPrivacy,
    userId,
    loadPerson,
    rememberPeople,
    refresh,
    refreshNotifications,
    markNotificationsRead,
    acceptRequest,
    rejectRequest,
    removeFollower,
  ]);
  return <Ctx value={value}>{children}</Ctx>;
}

export function useFollow(): State {
  const v = use(Ctx);
  if (!v) throw new Error('useFollow, FollowProvider içinde kullanılmalı.');
  return v;
}
