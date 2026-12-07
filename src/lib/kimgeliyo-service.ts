import { DEMO_FRIENDS, type Friend } from '@/lib/demo-friends';
import { findReason } from '@/lib/event-reasons';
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
};

export type NewEventInput = Omit<KimGeliyoEvent, 'id' | 'ownerId' | 'createdAt' | 'attendees'>;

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
  /** Bekleyen ve gönderilen davet bildirimleri. */
  listNotifications(userId: string): Promise<InviteNotification[]>;
}

export class EventNotFoundError extends Error {
  constructor() {
    super('Etkinlik bulunamadı.');
    this.name = 'EventNotFoundError';
  }
}

export const DEMO_ACCOUNT_USERNAME = 'fambo';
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

export function createKimGeliyoService(deps: { store: KeyValueStore; newId: () => string; now?: () => number }): KimGeliyoService {
  const { store, newId } = deps;
  const now = deps.now ?? Date.now;

  async function readEvents(userId: string) {
    return parseList<KimGeliyoEvent>(await store.getItem(eventsKey(userId))).map((e) => ({ ...e, attendees: e.attendees ?? {} }));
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
      const seed = username === DEMO_ACCOUNT_USERNAME ? [...DEMO_FRIENDS] : [];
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
      };
      const events = await readEvents(userId);
      events.push(event);
      await store.setItem(eventsKey(userId), JSON.stringify(events));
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
        const a = attendee(e, friendId);
        const next: Attendee = { ...a, rsvp, attended: rsvp === 'going' ? a.attended : null };
        if (rsvp === 'notGoing' && excuse?.trim()) next.excuse = excuse.trim();
        else delete next.excuse;
        return { ...e, attendees: { ...e.attendees, [friendId]: next } };
      });
    },

    async setAttendance(userId, eventId, friendId, attended) {
      return updateEvent(userId, eventId, (e) => {
        if (Date.parse(e.startsAt) > now()) throw new Error('Etkinlik saati gelmeden yoklama alınamaz.');
        const a = attendee(e, friendId);
        if (a.rsvp !== 'going') throw new Error('Yalnızca "katılıyorum" diyenler için yoklama alınır.');
        return { ...e, attendees: { ...e.attendees, [friendId]: { ...a, attended } } };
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
