import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/lib/auth';
import { withAllBadges, type StatsView } from '@/lib/badges';
import { FREE_STATUS, type Entitlement, type EventQuota, type PremiumStatus } from '@/lib/entitlements';
import { errorToMessage } from '@/lib/errors';
import { hatirlatmasiKurulacaklar } from '@/lib/bildirim-izni';
import { nativeReminders } from '@/lib/event-reminders-native';
import { accountService, etkinlikleriGetir, kimGeliyoService } from '@/lib/kimgeliyo-backend';
import { kurulanEtkinlik, type KimGeliyoEvent, type NewEventInput, type ReactionKind } from '@/lib/kimgeliyo-service';
import { ayniysaKoru, listeyiKoru } from '@/lib/ayni-kal';
import { createJoiner, createRequestSeq, loadLatest } from '@/lib/request-seq';

/** Sunucudan okuma durumu: 'error' iken ekran eski veri yerine "Tekrar dene" gösterir. */
export type LoadStatus = 'loading' | 'ready' | 'error';

type State = {
  /** Benim etkinliklerim (sahibi olduklarım + davet edildiklerim), sunucudan. */
  events: KimGeliyoEvent[];
  eventsStatus: LoadStatus;
  /** Okunamadıysa Türkçe hata metni. */
  eventsError: string | null;
  /** Etkinlikleri sunucudan yeniden okur (ekrana dönünce, uygulama öne gelince, "Tekrar dene"). */
  refreshEvents: () => Promise<void>;
  /** Tek etkinliği sunucudan okur ve listede günceller (yoksa ya da silindiyse hata atar). */
  loadEvent: (id: string) => Promise<KimGeliyoEvent>;
  /** Giriş yapan kullanıcının kimliği. */
  selfId: string | null;
  /** İlk yükleme sürüyor. */
  loading: boolean;
  /** imageBase64: isteğe bağlı etkinlik görseli; yüklenemezse etkinlik yine oluşur (görselsiz). */
  createEvent: (input: NewEventInput, imageBase64?: string | null) => Promise<KimGeliyoEvent>;
  deleteEvent: (id: string) => Promise<void>;
  /** Davetli olarak kendi yanıtım: Katılıyorum / Katılamıyorum (+ mazeret). */
  respond: (eventId: string, rsvp: 'going' | 'notGoing', excuse?: string | null) => Promise<void>;
  /** Sahip: "katılıyorum" diyen kişi geldi mi? */
  setAttendance: (eventId: string, userId: string, attended: boolean | null) => Promise<void>;
  closeEvent: (eventId: string) => Promise<void>;
  addComment: (eventId: string, text: string) => Promise<void>;
  deleteComment: (eventId: string, commentId: string) => Promise<void>;
  toggleReaction: (eventId: string, kind: ReactionKind, commentId?: string) => Promise<void>;
  /** Davetli: etkinlik başlayınca parolayı girer (yanlışsa hata atar). */
  submitParola: (eventId: string, parola: string) => Promise<void>;
  /** Premium durumu (sunucudan, GET /me/entitlement). */
  premium: PremiumStatus;
  /** Bu ayki etkinlik hakkı (ücretsizde ayda 2). */
  quota: EventQuota;
  /** Premium durumu en az bir kez sunucudan okundu mu? */
  entitlementLoaded: boolean;
  /** Premium durumunu ve hakkı yeniden okur. */
  refreshPremium: () => Promise<void>;
  /** Benim puanım ve rozetlerim (GET /me/stats); okunamadıysa null. */
  myStats: StatsView | null;
  myStatsError: string | null;
  refreshStats: () => Promise<void>;
};

/** Bildirim kurulamazsa (izin yok vb.) işlem yine tamamlanır. */
const quiet = (p: Promise<void>) => p.catch(() => {});

const EMPTY_QUOTA: EventQuota = { isPremium: false, limit: 2, used: 0, remaining: 2, canCreate: true, resetsAt: 0 };

const Ctx = createContext<State | null>(null);

/** Giriş yapan kullanıcının etkinlikleri, Premium durumu ve puanı: hepsi sunucudan. */
export function KimGeliyoProvider({ children }: PropsWithChildren) {
  const { session, profile } = useAuth();
  const userId = session?.userId ?? null;

  const [data, setData] = useState<{ userId: string | null; events: KimGeliyoEvent[]; status: LoadStatus; error: string | null }>({
    userId: null,
    events: [],
    status: 'loading',
    error: null,
  });
  const [ent, setEnt] = useState<{ userId: string | null; premium: PremiumStatus; quota: EventQuota } | null>(null);
  const [stats, setStats] = useState<{ userId: string | null; view: StatsView | null; error: string | null } | null>(null);
  // Eski liste cevabı daha yeni yenilemeyi ya da yerel değişikliği (replace/drop) ezmesin.
  const [eventsSeq] = useState(createRequestSeq);
  const [eventsJoiner] = useState(() => createJoiner<void>(eventsSeq));
  const tasindi = useRef(false);
  const userRef = useRef(userId);
  const eventsRef = useRef(data.events);
  useEffect(() => {
    eventsRef.current = data.events;
  }, [data.events]);
  useEffect(() => {
    userRef.current = userId;
  }, [userId]);

  /** Yalnızca hâlâ aynı kullanıcı açıksa yazar (çıkış/geçişte eski cevap karışmasın). */
  const commitEvents = useCallback((uid: string, events: KimGeliyoEvent[], status: LoadStatus, error: string | null) => {
    if (userRef.current !== uid) return;
    setData((d) => {
      if (d.userId !== uid) return { userId: uid, events, status, error };
      const korunan = listeyiKoru(d.events, events);
      return korunan === d.events && d.status === status && d.error === error ? d : { userId: uid, events: korunan, status, error };
    });
  }, []);

  const refreshEvents = useCallback(async () => {
    const uid = userId;
    if (!uid) return;
    // Açılışta sağlayıcı ve ana ekran birlikte ister: tek istek gider.
    const suren = eventsJoiner.suren(uid);
    if (suren) return suren;
    return eventsJoiner.calistir(uid, async () => {
      const res = await loadLatest(eventsSeq, () =>
        etkinlikleriGetir().then(
          (events): [KimGeliyoEvent[], LoadStatus, string | null] => [events, 'ready', null],
          // Eski veri gösterilmez: ekran "Tekrar dene" kutusu gösterir.
          (e: unknown): [KimGeliyoEvent[], LoadStatus, string | null] => [[], 'error', errorToMessage(e)],
        ),
      );
      if (!res) return;
      commitEvents(uid, ...res.value);
      // Güncellemeden sonra eski ses kanalındaki hatırlatmalar yeni kanala taşınır; yeniden girişte eksik olanlar kurulur.
      if (!tasindi.current && res.value[1] === 'ready') {
        tasindi.current = true;
        void nativeReminders.eskileriTasi(hatirlatmasiKurulacaklar(res.value[0], Date.now())).catch(() => {});
      }
    });
  }, [userId, commitEvents, eventsSeq, eventsJoiner]);

  const commitEnt = useCallback((uid: string, e: Entitlement) => {
    if (userRef.current === uid) setEnt((o) => ayniysaKoru(o, { userId: uid, premium: e.premium, quota: e.quota }));
  }, []);

  const refreshPremium = useCallback(async () => {
    const uid = userId;
    if (!uid) return;
    try {
      commitEnt(uid, await accountService.getEntitlement());
    } catch {
      // Okunamazsa son bilinen durum kalır; etkinlik kurarken sunucu yine denetler.
    }
  }, [userId, commitEnt]);

  const refreshStats = useCallback(async () => {
    const uid = userId;
    if (!uid) return;
    try {
      const view = await accountService.getMyStats();
      if (userRef.current === uid) setStats((o) => ayniysaKoru(o, { userId: uid, view, error: null }));
    } catch (e) {
      if (userRef.current === uid) setStats({ userId: uid, view: null, error: errorToMessage(e) });
    }
  }, [userId]);

  // Girişte ve uygulama öne gelince sunucudan oku (arka planda sorgu yok).
  useEffect(() => {
    // Yeni kullanıcıda eski liste gösterilmez: data.userId eşleşmeyince durum 'loading' sayılır.
    if (!userId) return;
    void refreshEvents();
    void refreshPremium();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        void refreshEvents();
        void refreshPremium();
      }
    });
    return () => sub.remove();
  }, [userId, refreshEvents, refreshPremium]);

  const replace = useCallback(
    (ev: KimGeliyoEvent) => {
      eventsSeq.bump();
      setData((d) => {
        const has = d.events.some((e) => e.id === ev.id);
        const events = has ? d.events.map((e) => (e.id === ev.id ? ev : e)) : [...d.events, ev];
        return { ...d, events: events.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)) };
      });
    },
    [eventsSeq],
  );

  const drop = useCallback(
    (id: string) => {
      eventsSeq.bump();
      setData((d) => ({ ...d, events: d.events.filter((e) => e.id !== id) }));
    },
    [eventsSeq],
  );

  const loadEvent = useCallback(
    async (id: string) => {
      try {
        const ev = await kimGeliyoService.getEvent(id);
        replace(ev);
        return ev;
      } catch (e) {
        if ((e as { code?: string }).code === 'event_not_found') drop(id);
        throw e;
      }
    },
    [replace, drop],
  );

  const createEvent = useCallback(
    async (input: NewEventInput, imageBase64?: string | null) => {
      try {
        const oncekiler = new Set(eventsRef.current.map((e) => e.id));
        let ev = await kimGeliyoService.createEvent(input).catch(async (e: unknown) => {
          // Cevap kaybolduysa etkinlik kurulmuş olabilir: varsa o kullanılır, ikinci kez basıp aynısı iki kez kurulmaz.
          const kod = (e as { code?: string }).code;
          const kurulan =
            kod === 'timeout' || kod === 'network_error'
              ? kurulanEtkinlik(await kimGeliyoService.listEvents().catch(() => []), input, oncekiler)
              : undefined;
          if (!kurulan) throw e;
          return kurulan;
        });
        if (imageBase64) {
          // Görsel yüklenemezse (eski sunucu, ağ, boyut) etkinlik görselsiz kalır; oluşturma asla engellenmez.
          ev = await kimGeliyoService.setEventImage(ev.id, imageBase64).catch(() => ev);
        }
        replace(ev);
        quiet(nativeReminders.scheduleStart(ev));
        return ev;
      } finally {
        // Hak sayacı sunucuda: başarılı da olsa reddedilse de güncel hali okunur.
        void refreshPremium();
      }
    },
    [replace, refreshPremium],
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      await kimGeliyoService.deleteEvent(id);
      quiet(nativeReminders.cancel(id));
      drop(id);
    },
    [drop],
  );

  const respond = useCallback(
    async (eventId: string, rsvp: 'going' | 'notGoing', excuse?: string | null) => {
      replace(await kimGeliyoService.setRsvp(eventId, rsvp, excuse));
    },
    [replace],
  );

  const setAttendance = useCallback(
    async (eventId: string, uid: string, attended: boolean | null) => {
      replace(await kimGeliyoService.setAttendance(eventId, uid, attended));
    },
    [replace],
  );

  const closeEvent = useCallback(
    async (eventId: string) => {
      replace(await kimGeliyoService.closeEvent(eventId));
      quiet(nativeReminders.cancel(eventId));
    },
    [replace],
  );

  const addComment = useCallback(
    async (eventId: string, text: string) => {
      replace(await kimGeliyoService.addComment(eventId, text));
    },
    [replace],
  );

  const deleteComment = useCallback(
    async (eventId: string, commentId: string) => {
      replace(await kimGeliyoService.deleteComment(eventId, commentId));
    },
    [replace],
  );

  const toggleReaction = useCallback(
    async (eventId: string, kind: ReactionKind, commentId?: string) => {
      replace(await kimGeliyoService.toggleReaction(eventId, kind, commentId));
    },
    [replace],
  );

  const submitParola = useCallback(
    async (eventId: string, parola: string) => {
      replace(await kimGeliyoService.submitParola(eventId, parola));
    },
    [replace],
  );

  const current = data.userId === userId;
  const events = useMemo(() => (current ? data.events : []), [current, data.events]);
  const eventsStatus: LoadStatus = current ? data.status : 'loading';
  const eventsError = current ? data.error : null;
  const entCurrent = !!ent && ent.userId === userId;
  const premium = entCurrent ? ent.premium : FREE_STATUS;
  const quota = entCurrent ? ent.quota : EMPTY_QUOTA;
  const statsCurrent = !!stats && stats.userId === userId;
  const myUsername = profile?.username ?? session?.username ?? null;
  // @kimgeliyo gibi vitrin hesaplarında tüm rozetler açık (badges.ts ALL_BADGES_USERNAMES).
  const myStats = useMemo(() => (statsCurrent ? withAllBadges(stats.view, myUsername) : null), [statsCurrent, stats, myUsername]);

  const value = useMemo<State>(
    () => ({
      events,
      eventsStatus,
      eventsError,
      refreshEvents,
      loadEvent,
      selfId: userId,
      loading: !!userId && eventsStatus === 'loading',
      createEvent,
      deleteEvent,
      respond,
      setAttendance,
      closeEvent,
      addComment,
      deleteComment,
      toggleReaction,
      submitParola,
      premium,
      quota,
      entitlementLoaded: entCurrent,
      refreshPremium,
      myStats,
      myStatsError: statsCurrent ? stats.error : null,
      refreshStats,
    }),
    [
      events,
      eventsStatus,
      eventsError,
      refreshEvents,
      loadEvent,
      userId,
      createEvent,
      deleteEvent,
      respond,
      setAttendance,
      closeEvent,
      addComment,
      deleteComment,
      toggleReaction,
      submitParola,
      premium,
      quota,
      entCurrent,
      refreshPremium,
      statsCurrent,
      stats,
      myStats,
      refreshStats,
    ],
  );
  return <Ctx value={value}>{children}</Ctx>;
}

export function useKimGeliyo(): State {
  const v = use(Ctx);
  if (!v) throw new Error('useKimGeliyo, KimGeliyoProvider içinde kullanılmalı.');
  return v;
}
