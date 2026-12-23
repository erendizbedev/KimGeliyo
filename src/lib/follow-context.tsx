import { createContext, use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { peopleService } from '@/lib/kimgeliyo-backend';
import { ayniysaKoru, listeyiKoru } from '@/lib/ayni-kal';
import { createJoiner, createRequestSeq, loadLatest } from '@/lib/request-seq';
import type { FollowCounts, ProfilePrivacy } from '@/lib/follow-service';
import {
  followActionFor,
  withFollowStatus,
  type AppNotification,
  type FollowRequest,
  type FollowStatus,
  type PersonSummary,
  type PersonView as ServerPerson,
} from '@/lib/people-service';

/** Bir kişinin takip görünümü (sunucudaki üye). */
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
  /** Takip ettiğin kişilerin kimlikleri (kabul edilmiş takipler). */
  following: string[];
  myPrivacy: ProfilePrivacy;
  myCounts: FollowCounts;
  /** Takip butonu: istek gönder / isteği geri al / takibi bırak. */
  toggleFollow: (targetId: string) => Promise<void>;
  setMyPrivacy: (p: ProfilePrivacy) => Promise<void>;
  /** Bilinen üyenin takip görünümü; henüz yüklenmediyse null (loadPerson). */
  person: (targetId: string) => FollowPersonView | null;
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
  /** Tek bildirimi okundu yapar (dokununca). */
  markNotificationRead: (id: string) => Promise<void>;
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
  let next = people;
  for (const p of list) {
    const eski = next[p.id];
    const yeni = eski ? ayniysaKoru(eski, { ...eski, ...p }) : p;
    if (yeni === eski) continue;
    if (next === people) next = { ...people };
    next[p.id] = yeni;
  }
  return next;
}

/** Yenileme sonucu: değişmeyen parçalar eski nesneyle kalır; hiçbir şey değişmediyse durum aynen döner (ekranlar yeniden çizilmez). */
function birlestir(s: Server, p: Partial<Server>): Server {
  const n: Server = { ...s, ...p };
  if (p.following) n.following = listeyiKoru(s.following, p.following);
  if (p.followers) n.followers = listeyiKoru(s.followers, p.followers);
  if (p.requests) n.requests = listeyiKoru(s.requests, p.requests);
  if (p.notifications) n.notifications = listeyiKoru(s.notifications, p.notifications);
  return (Object.keys(n) as (keyof Server)[]).every((k) => n[k] === s[k]) ? s : n;
}

const Ctx = createContext<State | null>(null);

/**
 * Giriş yapan kullanıcının takipleri, gelen istekleri, bildirimleri ve profil gizliliği.
 * Hepsi sunucuda (peopleService); telefonda kopya tutulmaz.
 */
export function FollowProvider({ children }: PropsWithChildren) {
  const { session, profile, updateProfile } = useAuth();
  const userId = session?.userId ?? null;
  const current = useRef<string | null>(userId);
  // Geç gelen sunucu cevapları yalnızca hâlâ aynı kullanıcı açıksa yazılır. Layout effect: oturumla aynı çizimde
  // kurulan sayfanın (bildirim ya da bağlantıyla soğuk açılış) ilk isteğinden önce kullanıcı bilinir.
  useLayoutEffect(() => {
    current.current = userId;
  }, [userId]);

  const [server, setServer] = useState<Server>(() => emptyServer(null));
  // Eski yenileme cevabı daha yeni yenilemeyi ya da yerel değişikliği (takip, istek yanıtı vb.) ezmesin.
  const [listSeq] = useState(createRequestSeq);
  const [notifSeq] = useState(createRequestSeq);
  const [listJoiner] = useState(() => createJoiner<string>(listSeq));
  /** Yerel değişiklik: o ana kadar başlamış yenilemelerin sonucu yazılmaz (yeniden okunur). */
  const localChange = useCallback(() => {
    listSeq.bump();
    notifSeq.bump();
  }, [listSeq, notifSeq]);

  /** Yalnızca hâlâ aynı kullanıcı açıksa yazar (çıkış/geçişte eski cevap karışmasın). */
  const patchServer = useCallback((uid: string, fn: (s: Server) => Server) => {
    if (current.current !== uid) return;
    setServer((s) => fn(s.userId === uid ? s : emptyServer(uid)));
  }, []);

  const refreshNotifications = useCallback(async () => {
    const uid = current.current;
    if (!uid) return '';
    // Tam yenileme (listeler + bildirimler) sürüyorsa bildirimler onunla gelir: aynı istekler ikinci kez gitmez.
    const suren = listJoiner.suren(uid);
    if (suren) return suren;
    const res = await loadLatest(notifSeq, () =>
      Promise.all([peopleService.listNotifications(), peopleService.listFollowRequests()]).then(
        ([n, requests]) => ({
          error: '',
          update: (s: Server): Server =>
            birlestir(s, {
              notifications: n.notifications,
              unread: n.unread,
              requests,
              people: remember(s.people, [...requests, ...n.notifications.flatMap((x) => (x.user ? [x.user] : []))]),
            }),
        }),
        // Zil rozeti sessiz kalır; bildirim ekranı bu metni gösterir.
        (e: unknown) => ({ error: errorToMessage(e, 'Bildirimler yüklenemedi.'), update: null }),
      ),
    );
    if (!res) return '';
    if (res.value.update) patchServer(uid, res.value.update);
    return res.value.error;
  }, [patchServer, notifSeq, listJoiner]);

  const refresh = useCallback(async () => {
    const uid = current.current;
    if (!uid) return;
    if (listJoiner.suren(uid)) return void (await listJoiner.suren(uid));
    // Liste zaten ekrandaysa "yükleniyor"a dönülmez: ekran titremez, gereksiz çizim olmaz.
    patchServer(uid, (s) => (s.listStatus === 'ready' ? s : { ...s, listStatus: 'loading', listError: '' }));
    await listJoiner.calistir(uid, async () => {
      const res = await loadLatest(listSeq, () =>
        Promise.all([
          peopleService.listFollowing(),
          peopleService.listFollowers(),
          peopleService.listFollowRequests(),
          peopleService.listNotifications(),
        ]).then(
          ([following, followers, requests, n]) =>
            ({
              hata: '',
              update: (s: Server): Server =>
                birlestir(s, {
                  following,
                  followers,
                  requests,
                  notifications: n.notifications,
                  unread: n.unread,
                  people: remember(s.people, [...following, ...followers, ...requests]),
                  listStatus: 'ready',
                  listError: '',
                }),
            }),
          (e: unknown) => {
            const hata = errorToMessage(e, 'Liste yüklenemedi.');
            return { hata, update: (s: Server): Server => ({ ...s, listStatus: 'error', listError: hata }) };
          },
        ),
      );
      if (res) patchServer(uid, res.value.update);
      return res?.value.hata ?? '';
    });
  }, [patchServer, listSeq, listJoiner]);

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
      localChange();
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
    [patchServer, localChange],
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
      const known = server.userId === userId ? server.people[targetId] : undefined;
      const action = followActionFor(known?.follow_status ?? 'none');
      const status = action === 'follow' ? await peopleService.follow(targetId) : await peopleService.unfollow(targetId);
      setStatus(userId, targetId, status);
      // Profil açıksa (ya da kişi henüz bilinmiyorsa) sayılar ve görünürlük sunucudan tazelenir.
      if (!known || 'followers_count' in known) loadPerson(targetId).catch(() => undefined);
    },
    [userId, server, setStatus, loadPerson],
  );

  // Gizlilik profilin parçası: PATCH /auth/me ile değişir, profil sunucudan güncel gelir.
  const setMyPrivacy = useCallback((p: ProfilePrivacy) => updateProfile({ privacy: p }), [updateProfile]);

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
    localChange();
    // Rozet sıfırlanır; satırlar bu açılışta "yeni" olarak işaretli kalır, sonraki yenilemede okunmuş gelir.
    patchServer(uid, (s) => ({ ...s, unread: 0, notifications: s.notifications.map((n) => ({ ...n, read: true })) }));
  }, [patchServer, localChange]);

  const markNotificationRead = useCallback(
    async (id: string) => {
      const uid = current.current;
      if (!uid) return;
      localChange();
      patchServer(uid, (s) => {
        const n = s.notifications.find((x) => x.id === id);
        if (!n || n.read) return s;
        return {
          ...s,
          unread: Math.max(0, s.unread - 1),
          notifications: s.notifications.map((x) => (x.id === id ? { ...x, read: true } : x)),
        };
      });
      // Bildirim artık yoksa (404) da sorun değil.
      await peopleService.markNotificationRead(id).catch(() => undefined);
    },
    [patchServer, localChange],
  );

  const answerRequest = useCallback(
    async (requesterId: string, accept: boolean) => {
      const uid = current.current;
      if (!uid) return;
      if (accept) await peopleService.acceptRequest(requesterId);
      else await peopleService.rejectRequest(requesterId);
      localChange();
      patchServer(uid, (s) => {
        const req = s.requests.find((r) => r.id === requesterId);
        const followers =
          accept && req && !s.followers.some((f) => f.id === requesterId) ? [...s.followers, { ...req, follows_me: true }] : s.followers;
        const people = s.people[requesterId] ? { ...s.people, [requesterId]: { ...s.people[requesterId], follows_me: accept } } : s.people;
        return { ...s, followers, people, requests: s.requests.filter((r) => r.id !== requesterId) };
      });
    },
    [patchServer, localChange],
  );

  const acceptRequest = useCallback((id: string) => answerRequest(id, true), [answerRequest]);
  const rejectRequest = useCallback((id: string) => answerRequest(id, false), [answerRequest]);

  const removeFollower = useCallback(
    async (id: string) => {
      const uid = current.current;
      if (!uid) return;
      await peopleService.removeFollower(id);
      localChange();
      patchServer(uid, (s) => ({
        ...s,
        followers: s.followers.filter((f) => f.id !== id),
        people: s.people[id] ? { ...s.people, [id]: { ...s.people[id], follows_me: false } } : s.people,
      }));
    },
    [patchServer, localChange],
  );

  const myPrivacy: ProfilePrivacy = profile?.privacy ?? 'public';
  const srv = useMemo(() => (server.userId === userId ? server : emptyServer(userId)), [server, userId]);

  const value = useMemo<State>(() => {
    const following = srv.following.map((p) => p.id);
    return {
      following,
      myPrivacy,
      myCounts: { followers: srv.followers.length, following: following.length },
      toggleFollow,
      setMyPrivacy,
      person: (targetId) => {
        const remote = srv.people[targetId];
        if (!remote) return null;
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
      markNotificationRead,
      acceptRequest,
      rejectRequest,
      removeFollower,
    };
  }, [
    srv,
    myPrivacy,
    toggleFollow,
    setMyPrivacy,
    loadPerson,
    rememberPeople,
    refresh,
    refreshNotifications,
    markNotificationsRead,
    markNotificationRead,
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
