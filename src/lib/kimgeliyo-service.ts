import { DEMO_FRIENDS, type Friend } from '@/lib/demo-friends';
import type { EntitlementService } from '@/lib/entitlements';
import { findReason } from '@/lib/event-reasons';
import { isCardForReason } from '@/lib/invite-cards';
import type { KeyValueStore } from '@/lib/local-auth-service';

const DEMO_BIRTH = new Map(DEMO_FRIENDS.map((f) => [f.id, f.birth_date ?? null]));
function withDemoBirthDate(f: Friend): Friend {
  return f.birth_date === undefined && DEMO_BIRTH.has(f.id) ? { ...f, birth_date: DEMO_BIRTH.get(f.id) } : f;
}

/** Etkinlik konumu. lat/lng şimdilik yok; harita uygulamasında ad + adresle aranır. */
export type EventLocation = { name: string; address: string };

/** Davetlinin yanıtı. */
export type Rsvp = 'pending' | 'going' | 'notGoing';

export type Attendee = {
  rsvp: Rsvp;
  /** "Katılamıyorum" derken yazdığı mazeret */
  excuse?: string;
  /** Etkinlikten sonra organizatörün işareti: geldi / gelmedi. null = işaretlenmedi. */
  attended: boolean | null;
};

/** Davet bildirimi. Sunucu yokken cihazda sırada bekler; arka uç bağlanınca gönderilir. */
export type InviteNotification = {
  id: string;
  eventId: string;
  toFriendId: string;
  text: string;
  createdAt: string;
  status: 'queued' | 'sent';
};

/**
 * Tepki türleri: beğeni, kalp. Yeni tür eklemek için listeye anahtar yazmak
 * (ve arayüzde ikonunu tanımlamak) yeter; kayıt biçimi değişmez.
 */
export const REACTION_KINDS = ['like', 'heart'] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];

/** Bir kişinin bir tepkisi. by = kullanıcı ya da arkadaş kimliği. */
export type Reaction = { kind: ReactionKind; by: string; at: string };

/** Etkinlik kapandıktan sonra katılanların yorumu. */
export type EventComment = {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
  reactions: Reaction[];
};

export const MAX_COMMENT = 500;

export type KimGeliyoEvent = {
  id: string;
  ownerId: string;
  reason: string;
  title: string;
  /** ISO tarih-saat */
  startsAt: string;
  inviteeIds: string[];
  location: EventLocation | null;
  details: string;
  notes: string;
  createdAt: string;
  attendees: Record<string, Attendee>;
  /** Organizatör yoklamayı bitirip etkinliği kapattığında. Sosyal puan bundan sonra işlenir. */
  closedAt: string | null;
  /** Kapanıştan sonra katılanların yorumları */
  comments: EventComment[];
  /** Etkinliğe verilen destek tepkileri (beğeni, kalp) */
  reactions: Reaction[];
  /**
   * Premium özel davet kartı (invite-cards.ts, madde 5.4). null = kart yok.
   * Yalnızca Premium kullanıcı ve o sebebe ait kartla dolar.
   */
  inviteCardId: string | null;
  /**
   * YER TUTUCU (madde 5.3, "konuşma bekliyor"): Premium'da 1 yardımcı etkinlik sorumlusu.
   * Şimdilik her zaman null; kurallar konuşulunca doldurulacak.
   */
  helperOrganizerId: string | null;
  /**
   * YER TUTUCU (madde 5.5, karar bekliyor): özel davet ve buluşmalara özel kod.
   * Şimdilik her zaman null.
   */
  inviteCode: string | null;
};

type ServerManaged =
  | 'id'
  | 'ownerId'
  | 'createdAt'
  | 'attendees'
  | 'closedAt'
  | 'comments'
  | 'reactions'
  | 'inviteCardId'
  | 'helperOrganizerId'
  | 'inviteCode';

export type NewEventInput = Omit<KimGeliyoEvent, ServerManaged> & {
  /** Premium davet kartı seçimi; ücretsiz kullanıcıda ya da sebebe uymayan kartta yok sayılır. */
  inviteCardId?: string | null;
};

export type EventFieldError = 'reason' | 'startsAt' | 'past' | 'invitees' | 'title';

export const EVENT_ERROR_MESSAGES: Record<EventFieldError, string> = {
  reason: 'Bir buluşma sebebi seç.',
  startsAt: 'Tarih ve saat seç.',
  past: 'Geçmiş bir saat seçilemez.',
  invitees: 'En az bir kişi seç.',
  title: 'Başlık en fazla 80 karakter olabilir.',
};

export const MAX_TITLE = 80;

/** Formu kaydetmeden önce denetler; ilk hatayı döner. */
export function validateEvent(input: Partial<NewEventInput>, now = Date.now()): EventFieldError | null {
  if (!findReason(input.reason)) return 'reason';
  const t = input.startsAt ? Date.parse(input.startsAt) : NaN;
  if (Number.isNaN(t)) return 'startsAt';
  if (t < now - 60_000) return 'past';
  if (!input.inviteeIds?.length) return 'invitees';
  if ((input.title ?? '').trim().length > MAX_TITLE) return 'title';
  return null;
}

export class EventValidationError extends Error {
  readonly field: EventFieldError;
  constructor(field: EventFieldError) {
    super(EVENT_ERROR_MESSAGES[field]);
    this.name = 'EventValidationError';
    this.field = field;
  }
}

export interface KimGeliyoService {
  /** Kullanıcının arkadaşları. Deneme hesabında (fambo) ilk seferde 25 demo arkadaş eklenir. */
  listFriends(userId: string, username: string | null): Promise<Friend[]>;
  /** Kullanıcının etkinlikleri, tarihe göre (yakın olan önce). */
  listEvents(userId: string): Promise<KimGeliyoEvent[]>;
  getEvent(userId: string, id: string): Promise<KimGeliyoEvent | null>;
  createEvent(userId: string, input: NewEventInput): Promise<KimGeliyoEvent>;
  deleteEvent(userId: string, id: string): Promise<void>;
  /** Davetlinin yanıtını kaydeder (şimdilik organizatör demo olarak işaretler). */
  setRsvp(userId: string, eventId: string, friendId: string, rsvp: Rsvp, excuse?: string): Promise<KimGeliyoEvent>;
  /** Etkinlik saati geldikten sonra: kişi geldi mi? */
  setAttendance(userId: string, eventId: string, friendId: string, attended: boolean | null): Promise<KimGeliyoEvent>;
  /**
   * Yoklamayı bitirir ve etkinliği kapatır. "Katılıyorum" deyip işaretlenmeyenler geldi sayılır
   * (yani hiç işaret yoksa "herkes geldi"). Kapanınca yanıt ve yoklama değişmez.
   */
  closeEvent(userId: string, eventId: string): Promise<KimGeliyoEvent>;
  /** Kapanmış etkinliğe katılan biri (organizatör ya da gelen) yorum yazar. */
  addComment(userId: string, eventId: string, authorId: string, text: string): Promise<KimGeliyoEvent>;
  /** Yorumu yazan ya da organizatör siler. */
  deleteComment(userId: string, eventId: string, commentId: string, actorId: string): Promise<KimGeliyoEvent>;
  /**
   * Tepki verir/geri alır. commentId yoksa etkinliğe: organizatör ve "katılıyorum" diyenler
   * etkinlikten önce de destekleyebilir (kapanışta gelmedi işaretlenen veremez).
   * commentId varsa yoruma: yalnızca kapanmış etkinlikte, katılanlar.
   */
  toggleReaction(userId: string, eventId: string, actorId: string, kind: ReactionKind, commentId?: string): Promise<KimGeliyoEvent>;
  /** Bekleyen ve gönderilen davet bildirimleri. */
  listNotifications(userId: string): Promise<InviteNotification[]>;
}

export class EventNotFoundError extends Error {
  constructor() {
    super('Etkinlik bulunamadı.');
    this.name = 'EventNotFoundError';
  }
}

export class EventClosedError extends Error {
  constructor() {
    super('Etkinlik kapandı; yanıt ve yoklama artık değişmez.');
    this.name = 'EventClosedError';
  }
}

export class NotParticipantError extends Error {
  constructor() {
    super('Yalnızca etkinliğe katılanlar yorum yapabilir ve tepki verebilir.');
    this.name = 'NotParticipantError';
  }
}

/** Etkinlik saati geldi ama organizatör henüz kapatmadı: yoklama bekliyor. */
export function needsClosing(e: Pick<KimGeliyoEvent, 'startsAt' | 'closedAt'>, now = Date.now()): boolean {
  return !e.closedAt && Date.parse(e.startsAt) <= now;
}

/** Etkinliğe dahil olanlar: organizatör ve "katılıyorum" deyip gelenler. */
export function isParticipant(e: Pick<KimGeliyoEvent, 'ownerId' | 'attendees'>, id: string): boolean {
  if (id === e.ownerId) return true;
  const a = e.attendees[id];
  return a?.rsvp === 'going' && a.attended === true;
}

/** Etkinliğe destek tepkisi verebilir mi: organizatör ya da "katılıyorum" deyip gelmedi işaretlenmeyen. */
export function canSupport(e: Pick<KimGeliyoEvent, 'ownerId' | 'attendees'>, id: string): boolean {
  if (id === e.ownerId) return true;
  const a = e.attendees[id];
  return a?.rsvp === 'going' && a.attended !== false;
}

/** Bir tepki listesinde bu türden kaç tane var, ben verdim mi? */
export function reactionSummary(list: Reaction[], kind: ReactionKind, me: string) {
  const of = list.filter((r) => r.kind === kind);
  return { count: of.length, mine: of.some((r) => r.by === me) };
}

function toggle(list: Reaction[], kind: ReactionKind, by: string, at: string): Reaction[] {
  const has = list.some((r) => r.kind === kind && r.by === by);
  return has ? list.filter((r) => !(r.kind === kind && r.by === by)) : [...list, { kind, by, at }];
}

export const DEMO_ACCOUNT_USERNAME = 'fambo';

/**
 * Demo arkadaşlar ve demo geçmiş yalnızca deneme hesabında (fambo). Sınırsız Premium alan
 * diğer test hesapları (ör. fatih, entitlements.ts PREMIUM_TEST_USERNAMES) bunları almaz.
 */
export function isDemoAccount(username: string | null | undefined): boolean {
  return username === DEMO_ACCOUNT_USERNAME;
}
const friendsKey = (u: string) => `kimgeliyo.friends.${u}`;
const eventsKey = (u: string) => `kimgeliyo.events.${u}`;
const notificationsKey = (u: string) => `kimgeliyo.notifications.${u}`;

function parseList<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? (v as T[]) : [];
  } catch {
    return [];
  }
}

export function createKimGeliyoService(deps: {
  store: KeyValueStore;
  newId: () => string;
  now?: () => number;
  /**
   * Premium kuralları (kilitli sebepler, ücretsizde ayda 2 etkinlik). Verilmezse sınır yok
   * (eski testler ve demo geçmişi için).
   */
  entitlements?: EntitlementService;
}): KimGeliyoService {
  const { store, newId, entitlements } = deps;
  const now = deps.now ?? Date.now;

  async function readEvents(userId: string) {
    return parseList<KimGeliyoEvent>(await store.getItem(eventsKey(userId))).map((e) => ({
      ...e,
      attendees: e.attendees ?? {},
      closedAt: e.closedAt ?? null,
      comments: (e.comments ?? []).map((c) => ({ ...c, reactions: c.reactions ?? [] })),
      reactions: e.reactions ?? [],
      inviteCardId: e.inviteCardId ?? null,
      helperOrganizerId: e.helperOrganizerId ?? null,
      inviteCode: e.inviteCode ?? null,
    }));
  }

  async function updateEvent(userId: string, eventId: string, fn: (e: KimGeliyoEvent) => KimGeliyoEvent) {
    const events = await readEvents(userId);
    const i = events.findIndex((e) => e.id === eventId);
    if (i < 0) throw new EventNotFoundError();
    events[i] = fn(events[i]);
    await store.setItem(eventsKey(userId), JSON.stringify(events));
    return events[i];
  }

  function attendee(e: KimGeliyoEvent, friendId: string): Attendee {
    if (!e.inviteeIds.includes(friendId)) throw new Error('Bu kişi davetli değil.');
    return e.attendees[friendId] ?? { rsvp: 'pending', attended: null };
  }

  return {
    async listFriends(userId, username) {
      const raw = await store.getItem(friendsKey(userId));
      // Doğum tarihi sonradan eklendi: eski kayıtlı demo arkadaşlara örnek tarihi tamamla.
      if (raw !== null) return parseList<Friend>(raw).map(withDemoBirthDate);
      const seed = isDemoAccount(username) ? [...DEMO_FRIENDS] : [];
      await store.setItem(friendsKey(userId), JSON.stringify(seed));
      return seed;
    },

    async listEvents(userId) {
      return (await readEvents(userId)).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    },

    async getEvent(userId, id) {
      return (await readEvents(userId)).find((e) => e.id === id) ?? null;
    },

    async createEvent(userId, input) {
      const err = validateEvent(input, now());
      if (err) throw new EventValidationError(err);
      const reason = findReason(input.reason)!;
      // Kilitli sebep ve aylık hak kontrolü (Premium kuralları).
      if (entitlements) await entitlements.assertCanCreate(userId, reason.key);
      const premium = entitlements ? (await entitlements.getStatus(userId)).isPremium : false;
      const inviteCardId = premium && isCardForReason(input.inviteCardId, reason.key) ? input.inviteCardId! : null;
      const inviteeIds = [...new Set(input.inviteeIds)];
      const event: KimGeliyoEvent = {
        id: newId(),
        ownerId: userId,
        reason: reason.key,
        title: input.title.trim() || reason.label,
        startsAt: new Date(input.startsAt).toISOString(),
        inviteeIds,
        location:
          input.location && (input.location.name.trim() || input.location.address.trim())
            ? { name: input.location.name.trim(), address: input.location.address.trim() }
            : null,
        details: input.details.trim(),
        notes: input.notes.trim(),
        createdAt: new Date(now()).toISOString(),
        attendees: Object.fromEntries(inviteeIds.map((id) => [id, { rsvp: 'pending', attended: null } as Attendee])),
        closedAt: null,
        comments: [],
        reactions: [],
        inviteCardId,
        helperOrganizerId: null,
        inviteCode: null,
      };
      const events = await readEvents(userId);
      events.push(event);
      await store.setItem(eventsKey(userId), JSON.stringify(events));
      // Aylık sayaca yaz: silmek hakkı geri vermez.
      if (entitlements) await entitlements.recordCreation(userId, event.createdAt);
      // Eklenen her kişiye davet bildirimi (arka uç bağlanınca gönderilecek).
      const queue = parseList<InviteNotification>(await store.getItem(notificationsKey(userId)));
      for (const id of inviteeIds) {
        queue.push({
          id: newId(),
          eventId: event.id,
          toFriendId: id,
          text: `"${event.title}" etkinliğine davet edildin. Geliyor musun?`,
          createdAt: event.createdAt,
          status: 'queued',
        });
      }
      await store.setItem(notificationsKey(userId), JSON.stringify(queue));
      return event;
    },

    async setRsvp(userId, eventId, friendId, rsvp, excuse) {
      return updateEvent(userId, eventId, (e) => {
        if (e.closedAt) throw new EventClosedError();
        const a = attendee(e, friendId);
        const next: Attendee = { ...a, rsvp, attended: rsvp === 'going' ? a.attended : null };
        if (rsvp === 'notGoing' && excuse?.trim()) next.excuse = excuse.trim();
        else delete next.excuse;
        return { ...e, attendees: { ...e.attendees, [friendId]: next } };
      });
    },

    async setAttendance(userId, eventId, friendId, attended) {
      return updateEvent(userId, eventId, (e) => {
        if (e.closedAt) throw new EventClosedError();
        if (Date.parse(e.startsAt) > now()) throw new Error('Etkinlik saati gelmeden yoklama alınamaz.');
        const a = attendee(e, friendId);
        if (a.rsvp !== 'going') throw new Error('Yalnızca "katılıyorum" diyenler için yoklama alınır.');
        return { ...e, attendees: { ...e.attendees, [friendId]: { ...a, attended } } };
      });
    },

    async closeEvent(userId, eventId) {
      return updateEvent(userId, eventId, (e) => {
        if (e.closedAt) throw new EventClosedError();
        if (Date.parse(e.startsAt) > now()) throw new Error('Etkinlik saati gelmeden kapatılamaz.');
        const attendees = Object.fromEntries(
          Object.entries(e.attendees).map(([id, a]) => [id, a.rsvp === 'going' && a.attended === null ? { ...a, attended: true } : a]),
        );
        return { ...e, attendees, closedAt: new Date(now()).toISOString() };
      });
    },

    async addComment(userId, eventId, authorId, text) {
      const body = text.trim();
      if (!body) throw new Error('Yorum boş olamaz.');
      if (body.length > MAX_COMMENT) throw new Error(`Yorum en fazla ${MAX_COMMENT} karakter olabilir.`);
      return updateEvent(userId, eventId, (e) => {
        if (!e.closedAt) throw new Error('Yorumlar etkinlik kapandıktan sonra açılır.');
        if (!isParticipant(e, authorId)) throw new NotParticipantError();
        const c: EventComment = { id: newId(), authorId, text: body, createdAt: new Date(now()).toISOString(), reactions: [] };
        return { ...e, comments: [...e.comments, c] };
      });
    },

    async deleteComment(userId, eventId, commentId, actorId) {
      return updateEvent(userId, eventId, (e) => {
        const c = e.comments.find((x) => x.id === commentId);
        if (!c) throw new Error('Yorum bulunamadı.');
        if (c.authorId !== actorId && e.ownerId !== actorId) throw new Error('Bu yorumu yalnızca yazan ya da organizatör silebilir.');
        return { ...e, comments: e.comments.filter((x) => x.id !== commentId) };
      });
    },

    async toggleReaction(userId, eventId, actorId, kind, commentId) {
      if (!(REACTION_KINDS as readonly string[]).includes(kind)) throw new Error('Bilinmeyen tepki.');
      return updateEvent(userId, eventId, (e) => {
        const at = new Date(now()).toISOString();
        if (!commentId) {
          if (!canSupport(e, actorId)) throw new NotParticipantError();
          return { ...e, reactions: toggle(e.reactions, kind, actorId, at) };
        }
        if (!e.closedAt) throw new Error('Yorumlar etkinlik kapandıktan sonra açılır.');
        if (!isParticipant(e, actorId)) throw new NotParticipantError();
        if (!e.comments.some((c) => c.id === commentId)) throw new Error('Yorum bulunamadı.');
        return {
          ...e,
          comments: e.comments.map((c) => (c.id === commentId ? { ...c, reactions: toggle(c.reactions, kind, actorId, at) } : c)),
        };
      });
    },

    async listNotifications(userId) {
      return parseList<InviteNotification>(await store.getItem(notificationsKey(userId)));
    },

    async deleteEvent(userId, id) {
      const events = (await readEvents(userId)).filter((e) => e.id !== id);
      await store.setItem(eventsKey(userId), JSON.stringify(events));
      const queue = parseList<InviteNotification>(await store.getItem(notificationsKey(userId))).filter((n) => n.eventId !== id);
      await store.setItem(notificationsKey(userId), JSON.stringify(queue));
    },
  };
}

/** Konumu telefondaki harita uygulamasında açan adres (API anahtarı gerekmez). */
export function mapsUrl(loc: EventLocation): string {
  const q = [loc.name, loc.address].map((s) => s.trim()).filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/** WhatsApp / paylaş menüsü için samimi davet metni. */
export function inviteMessage(ev: Pick<KimGeliyoEvent, 'title' | 'location'>, organizer: string, when: string): string {
  const lines = [`${organizer || 'Bir arkadaşın'} seni çağırıyor: "${ev.title}"`, `📅 ${when}`];
  const place = ev.location ? [ev.location.name, ev.location.address].filter(Boolean).join(', ') : '';
  if (place) lines.push(`📍 ${place}`);
  lines.push('', 'Geliyor musun? Kim Geliyo! 🚪');
  return lines.join('\n');
}
