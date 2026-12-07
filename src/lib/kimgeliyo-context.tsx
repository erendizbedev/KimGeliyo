import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { useAuth } from '@/lib/auth';
import type { Friend } from '@/lib/demo-friends';
import { demoHistory } from '@/lib/demo-history';
import { nativeReminders } from '@/lib/event-reminders-native';
import { kimGeliyoService } from '@/lib/kimgeliyo-backend';
import { DEMO_ACCOUNT_USERNAME, type KimGeliyoEvent, type NewEventInput, type ReactionKind, type Rsvp } from '@/lib/kimgeliyo-service';

type State = {
  friends: Friend[];
  events: KimGeliyoEvent[];
  /** Puan ve geçmiş için tüm etkinlikler: kendi etkinliklerin + deneme hesabında demo geçmiş. */
  history: KimGeliyoEvent[];
  /** Giriş yapan kullanıcının kimliği (geçmişte organizatör/davetli olarak geçer). */
  selfId: string | null;
  loading: boolean;
  createEvent: (input: NewEventInput) => Promise<KimGeliyoEvent>;
  deleteEvent: (id: string) => Promise<void>;
  setRsvp: (eventId: string, friendId: string, rsvp: Rsvp, excuse?: string) => Promise<void>;
  setAttendance: (eventId: string, friendId: string, attended: boolean | null) => Promise<void>;
  closeEvent: (eventId: string) => Promise<void>;
  /** Giriş yapan kullanıcı adına yorum */
  addComment: (eventId: string, text: string) => Promise<void>;
  deleteComment: (eventId: string, commentId: string) => Promise<void>;
  toggleReaction: (eventId: string, kind: ReactionKind, commentId?: string) => Promise<void>;
  friendById: (id: string) => Friend | undefined;
};

/** Bildirim kurulamazsa (izin yok vb.) etkinlik yine kaydedilir. */
const quiet = (p: Promise<void>) => p.catch(() => {});

const Ctx = createContext<State | null>(null);

/** Giriş yapan kullanıcının arkadaşları ve etkinlikleri. */
export function KimGeliyoProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const userId = session?.userId ?? null;
  const username = session?.username ?? null;
  const [data, setData] = useState<{ userId: string | null; friends: Friend[]; events: KimGeliyoEvent[] }>({
    userId: null,
    friends: [],
    events: [],
  });

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    Promise.all([kimGeliyoService.listFriends(userId, username), kimGeliyoService.listEvents(userId)])
      .then(([friends, events]) => {
        if (alive) setData({ userId, friends, events });
      })
      .catch(() => {
        if (alive) setData({ userId, friends: [], events: [] });
      });
    return () => {
      alive = false;
    };
  }, [userId, username]);

  const createEvent = useCallback(
    async (input: NewEventInput) => {
      if (!userId) throw new Error('Oturum yok.');
      const ev = await kimGeliyoService.createEvent(userId, input);
      quiet(nativeReminders.scheduleStart(ev));
      const events = await kimGeliyoService.listEvents(userId);
      setData((d) => ({ ...d, events }));
      return ev;
    },
    [userId],
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      if (!userId) return;
      await kimGeliyoService.deleteEvent(userId, id);
      quiet(nativeReminders.cancel(id));
      setData((d) => ({ ...d, events: d.events.filter((e) => e.id !== id) }));
    },
    [userId],
  );

  const replace = useCallback((ev: KimGeliyoEvent) => {
    setData((d) => ({ ...d, events: d.events.map((e) => (e.id === ev.id ? ev : e)) }));
  }, []);

  const setRsvp = useCallback(
    async (eventId: string, friendId: string, rsvp: Rsvp, excuse?: string) => {
      if (!userId) return;
      replace(await kimGeliyoService.setRsvp(userId, eventId, friendId, rsvp, excuse));
    },
    [userId, replace],
  );

  const setAttendance = useCallback(
    async (eventId: string, friendId: string, attended: boolean | null) => {
      if (!userId) return;
      replace(await kimGeliyoService.setAttendance(userId, eventId, friendId, attended));
    },
    [userId, replace],
  );

  const closeEvent = useCallback(
    async (eventId: string) => {
      if (!userId) return;
      replace(await kimGeliyoService.closeEvent(userId, eventId));
      quiet(nativeReminders.cancel(eventId));
    },
    [userId, replace],
  );

  const addComment = useCallback(
    async (eventId: string, text: string) => {
      if (!userId) return;
      replace(await kimGeliyoService.addComment(userId, eventId, userId, text));
    },
    [userId, replace],
  );

  const deleteComment = useCallback(
    async (eventId: string, commentId: string) => {
      if (!userId) return;
      replace(await kimGeliyoService.deleteComment(userId, eventId, commentId, userId));
    },
    [userId, replace],
  );

  const toggleReaction = useCallback(
    async (eventId: string, kind: ReactionKind, commentId?: string) => {
      if (!userId) return;
      replace(await kimGeliyoService.toggleReaction(userId, eventId, userId, kind, commentId));
    },
    [userId, replace],
  );

  const current = data.userId === userId;
  const friends = useMemo(() => (current ? data.friends : []), [current, data.friends]);
  const events = useMemo(() => (current ? data.events : []), [current, data.events]);
  const demo = useMemo(() => (userId && username === DEMO_ACCOUNT_USERNAME ? demoHistory(userId) : []), [userId, username]);
  const history = useMemo(() => [...demo, ...events], [demo, events]);
  const value = useMemo<State>(
    () => ({
      friends,
      events,
      history,
      selfId: userId,
      loading: !!userId && !current,
      createEvent,
      deleteEvent,
      setRsvp,
      setAttendance,
      closeEvent,
      addComment,
      deleteComment,
      toggleReaction,
      friendById: (id) => friends.find((f) => f.id === id),
    }),
    [friends, events, history, userId, current, createEvent, deleteEvent, setRsvp, setAttendance, closeEvent, addComment, deleteComment, toggleReaction],
  );
  return <Ctx value={value}>{children}</Ctx>;
}

export function useKimGeliyo(): State {
  const v = use(Ctx);
  if (!v) throw new Error('useKimGeliyo, KimGeliyoProvider içinde kullanılmalı.');
  return v;
}
