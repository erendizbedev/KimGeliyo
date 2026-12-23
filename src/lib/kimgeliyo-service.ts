import { createApiClient, isObj, ApiError, type ApiClientDeps } from '@/lib/api-client';
import { etkinlikDavetMetni } from '@/lib/davet-metinleri';
import { findReason } from '@/lib/event-reasons';
import { parsePerson, toTime, type PersonSummary } from '@/lib/people-service';

/**
 * Etkinlikler Kim Geliyo? sunucusunda (api/API.md 7). Telefonda etkinlik, yanıt, yoklama,
 * yorum ya da tepki SAKLANMAZ; her ekran sunucudan okur.
 *
 * Kurallar sunucuda uygulanır (kim yanıt verir, kim yoklama alır, kim yorum yazar…);
 * uygulama hangi butonu göstereceğini sunucunun `permissions` nesnesinden okur.
 */

/** Etkinlik konumu. lat/lng şimdilik yok; harita uygulamasında ad + adresle aranır. */
export type EventLocation = { name: string; address: string };

/** Davetlinin yanıtı. */
export type Rsvp = 'pending' | 'going' | 'notGoing';

/** Davetlinin durumu (sosyal puan ve geçmiş hesapları için kısa biçim). */
export type Attendee = {
  rsvp: Rsvp;
  /** "Katılamıyorum" derken yazdığı mazeret (yalnızca sahibe ve yazana görünür). */
  excuse?: string | null;
  /** Etkinlikten sonra organizatörün işareti: geldi / gelmedi. null = işaretlenmedi. */
  attended: boolean | null;
};

/** Davetli: kişi bilgisi + yanıtı. */
export type Invitee = PersonSummary & {
  rsvp: Rsvp;
  excuse: string | null;
  attended: boolean | null;
  /** Yanıt verdiği an (ms); yanıtsızsa null. */
  respondedAt: number | null;
  /** Etkinlik parolasını girdi mi (yalnızca sahibe ve kişinin kendisine; diğerlerine null). */
  parolaOk: boolean | null;
};

/**
 * Tepki türleri (sırayla): kalp ❤️, beğeni 👍, bakıyorum 👀. Yalnızca bu üçü.
 * Yeni tür eklemek için listeye anahtar yazmak (ve arayüzde emojisini tanımlamak) yeter.
 */
export const REACTION_KINDS = ['heart', 'like', 'eyes'] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];

/**
 * Her tepki türü için sayı, "ben verdim mi" ve (sunucu gönderirse) tepki verenler.
 * users yalnızca etkinlik sahibine gelir; gelmezse boş liste.
 */
export type ReactionSummary = Record<ReactionKind, { count: number; mine: boolean; users: PersonSummary[] }>;

/** Etkinlik kapandıktan sonra katılanların yorumu. */
export type EventComment = {
  id: string;
  author: PersonSummary | null;
  authorId: string;
  text: string;
  /** ISO tarih-saat */
  createdAt: string;
  reactions: ReactionSummary;
  /** Yorumu yazan ya da etkinlik sahibi silebilir. */
  canDelete: boolean;
};

/** Bakan kişiye göre izinler (sunucu hesaplar). */
export type EventPermissions = {
  canRsvp: boolean;
  canMarkAttendance: boolean;
  canClose: boolean;
  canDelete: boolean;
  canComment: boolean;
  canSupport: boolean;
  canReactToComments: boolean;
};

export const MAX_COMMENT = 500;
export const MAX_EXCUSE = 200;

export type KimGeliyoEvent = {
  id: string;
  owner: PersonSummary;
  ownerId: string;
  /** Bakan kişi etkinliğin sahibi mi davetlisi mi? */
  myRole: 'owner' | 'invitee';
  reason: string;
  title: string;
  /** ISO tarih-saat */
  startsAt: string;
  location: EventLocation | null;
  details: string;
  notes: string;
  createdAt: string;
  /** Organizatör yoklamayı bitirip etkinliği kapattığında. Sosyal puan bundan sonra işlenir. */
  closedAt: string | null;
  /** Kapanmamış ve saati gelmiş (yoklama bekliyor). */
  needsClosing: boolean;
  /** Premium özel davet kartı (invite-cards.ts). null = kart yok. */
  inviteCardId: string | null;
  /** YER TUTUCU (madde 5.3): Premium'da yardımcı etkinlik sorumlusu. Şimdilik hep null. */
  helperOrganizerId: string | null;
  /** YER TUTUCU (madde 5.5): özel davet kodu. Şimdilik hep null. */
  inviteCode: string | null;
  /** Etkinliğin parolası var mı (parolanın kendisi sunucudan hiç gelmez). */
  hasParola: boolean;
  /** Etkinlik görseli (kapak) adresi; oturum anahtarıyla okunur. Yoksa (ya da eski sunucuda) null → logo kapağı. */
  imageUrl: string | null;
  /** Bakan davetli parolayı girdi mi (sahipte hep false). */
  myParolaOk: boolean;
  /** Davetliler, davet sırasıyla. */
  invitees: Invitee[];
  inviteeIds: string[];
  /** Davetli kimliği → yanıt ve yoklama. */
  attendees: Record<string, Attendee>;
  counts: { going: number; notGoing: number; pending: number };
  reactions: ReactionSummary;
  /** Eskiden yeniye. */
  comments: EventComment[];
  permissions: EventPermissions;
};

export type NewEventInput = {
  reason: string;
  title: string;
  /** ISO tarih-saat */
  startsAt: string;
  inviteeIds: string[];
  location: EventLocation | null;
  details: string;
  notes: string;
  /** Premium davet kartı; yoksa null. */
  inviteCardId?: string | null;
  /** İsteğe bağlı etkinlik parolası (en az 4 karakter); yoksa null. */
  parola?: string | null;
};

export type EventFieldError = 'reason' | 'startsAt' | 'past' | 'invitees' | 'title' | 'parola';

export const EVENT_ERROR_MESSAGES: Record<EventFieldError, string> = {
  reason: 'Etkinlik türünü seç.',
  startsAt: 'Tarih ve saat seç.',
  past: 'Geçmiş bir saat seçilemez.',
  invitees: 'En az bir kişi seç.',
  title: 'Başlık en fazla 80 karakter olabilir.',
  parola: 'Parola en az 4 karakter olmalı.',
};

export const MAX_TITLE = 80;
/** Etkinlik parolası (kırpılmış): en az 4, en çok 64 karakter (sunucuyla aynı). */
export const MIN_PAROLA = 4;
export const MAX_PAROLA = 64;

/** Parola alanı geçerli mi? Parola istenmiyorsa (null/boş açık değil) her zaman geçerli sayılır. */
export function isParolaValid(parola: string | null | undefined): boolean {
  if (parola == null) return true;
  const n = parola.trim().length;
  return n >= MIN_PAROLA && n <= MAX_PAROLA;
}

/**
 * Davetli parolayı girmeli mi? Davetli, etkinlik başlamış ve kapanmamış, parola var ve henüz
 * girmemiş. Ana sayfadaki kart ve etkinlik ekranındaki "Parolayı gir" kartı buna bakar.
 */
export function needsParola(
  e: Pick<KimGeliyoEvent, 'myRole' | 'hasParola' | 'myParolaOk' | 'startsAt' | 'closedAt'>,
  now = Date.now(),
): boolean {
  return e.myRole === 'invitee' && e.hasParola && !e.myParolaOk && !e.closedAt && Date.parse(e.startsAt) <= now;
}

/** Formu göndermeden önce denetler (sunucu da aynı kuralları uygular); ilk hatayı döner. */
export function validateEvent(input: Partial<NewEventInput>, now = Date.now()): EventFieldError | null {
  if (!findReason(input.reason)) return 'reason';
  const t = input.startsAt ? Date.parse(input.startsAt) : NaN;
  if (Number.isNaN(t)) return 'startsAt';
  if (t < now - 60_000) return 'past';
  if (!input.inviteeIds?.length) return 'invitees';
  if ((input.title ?? '').trim().length > MAX_TITLE) return 'title';
  if (!isParolaValid(input.parola)) return 'parola';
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

/** Etkinlik saati geldi ama organizatör henüz kapatmadı: yoklama bekliyor. */
export function needsClosing(e: Pick<KimGeliyoEvent, 'startsAt' | 'closedAt'>, now = Date.now()): boolean {
  return !e.closedAt && Date.parse(e.startsAt) <= now;
}

/** Bu kişinin etkinlikteki yanıtı (davetli değilse null). */
export function myInvite(e: Pick<KimGeliyoEvent, 'invitees'>, userId: string | null | undefined): Invitee | null {
  if (!userId) return null;
  return e.invitees.find((i) => i.id === userId) ?? null;
}

/**
 * Etkinlik ekranında gösterilecek hâl: listedeki (değişikliklerle güncel) ya da ekranın sunucudan
 * okuduğu. Liste okunamadıysa (ör. uygulama öne gelince bağlantı hatası) ya da henüz yüklenmediyse
 * açık etkinlik "bulunamadı" görünmez.
 */
export function eventToShow(
  list: readonly KimGeliyoEvent[],
  id: string,
  loaded: KimGeliyoEvent | null | undefined,
): KimGeliyoEvent | undefined {
  return list.find((e) => e.id === id) ?? (loaded && loaded.id === id ? loaded : undefined);
}

// ——— Sunucu cevabını okuma ———

const RSVPS: readonly string[] = ['pending', 'going', 'notGoing'];

const iso = (ms: number) => new Date(ms).toISOString();
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const bool = (v: unknown) => v === true;
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

export function parseReactions(raw: unknown): ReactionSummary {
  const r = isObj(raw) ? raw : {};
  const out = {} as ReactionSummary;
  for (const k of REACTION_KINDS) {
    const v = isObj(r[k]) ? (r[k] as Record<string, unknown>) : {};
    const users = Array.isArray(v.users) ? v.users.map(parsePerson).filter((p): p is PersonSummary => !!p) : [];
    out[k] = { count: num(v.count), mine: bool(v.mine), users };
  }
  return out;
}

function parseInvitee(raw: unknown): Invitee | null {
  const p = parsePerson(raw);
  if (!p || !isObj(raw)) return null;
  const att = raw.attended;
  return {
    ...p,
    rsvp: RSVPS.includes(raw.rsvp as string) ? (raw.rsvp as Rsvp) : 'pending',
    excuse: typeof raw.excuse === 'string' && raw.excuse ? raw.excuse : null,
    attended: att === true || att === false ? att : null,
    respondedAt: raw.responded_at == null ? null : toTime(raw.responded_at) || null,
    parolaOk: raw.parola_ok === true || raw.parola_ok === false ? raw.parola_ok : null,
  };
}

function parseComment(raw: unknown): EventComment | null {
  if (!isObj(raw) || typeof raw.id !== 'string') return null;
  const author = parsePerson(raw.author);
  return {
    id: raw.id,
    author,
    authorId: author?.id ?? '',
    text: str(raw.text),
    createdAt: iso(toTime(raw.created_at)),
    reactions: parseReactions(raw.reactions),
    canDelete: bool(raw.can_delete),
  };
}

function parsePermissions(raw: unknown): EventPermissions {
  const p = isObj(raw) ? raw : {};
  return {
    canRsvp: bool(p.can_rsvp),
    canMarkAttendance: bool(p.can_mark_attendance),
    canClose: bool(p.can_close),
    canDelete: bool(p.can_delete),
    canComment: bool(p.can_comment),
    canSupport: bool(p.can_support),
    canReactToComments: bool(p.can_react_to_comments),
  };
}

/** Sunucunun Event nesnesi → uygulamadaki etkinlik; bozuksa null. */
export function parseEvent(raw: unknown): KimGeliyoEvent | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !raw.id) return null;
  const owner = parsePerson(raw.owner);
  const startsAt = toTime(raw.starts_at);
  if (!owner || !startsAt) return null;
  const invitees = Array.isArray(raw.invitees) ? raw.invitees.map(parseInvitee).filter((i): i is Invitee => !!i) : [];
  const loc = isObj(raw.location) ? raw.location : null;
  const counts = isObj(raw.counts) ? raw.counts : {};
  const closed = raw.closed_at == null ? 0 : toTime(raw.closed_at);
  return {
    id: raw.id,
    owner,
    ownerId: owner.id,
    myRole: raw.my_role === 'owner' ? 'owner' : 'invitee',
    reason: str(raw.reason),
    title: str(raw.title) || findReason(str(raw.reason))?.label || 'Etkinlik',
    startsAt: iso(startsAt),
    location: loc ? { name: str(loc.name), address: str(loc.address) } : null,
    details: str(raw.details),
    notes: str(raw.notes),
    createdAt: iso(toTime(raw.created_at) || startsAt),
    closedAt: closed ? iso(closed) : null,
    needsClosing: bool(raw.needs_closing),
    inviteCardId: typeof raw.invite_card_id === 'string' && raw.invite_card_id ? raw.invite_card_id : null,
    helperOrganizerId: typeof raw.helper_organizer_id === 'string' ? raw.helper_organizer_id : null,
    inviteCode: typeof raw.invite_code === 'string' ? raw.invite_code : null,
    hasParola: bool(raw.has_parola),
    imageUrl: typeof raw.image_url === 'string' && /^https?:\/\//.test(raw.image_url) ? raw.image_url : null,
    myParolaOk: bool(raw.my_parola_ok),
    invitees,
    inviteeIds: invitees.map((i) => i.id),
    attendees: Object.fromEntries(
      invitees.map((i) => [i.id, i.excuse ? { rsvp: i.rsvp, excuse: i.excuse, attended: i.attended } : { rsvp: i.rsvp, attended: i.attended }]),
    ),
    counts: {
      going: num(counts.going),
      notGoing: num(counts.not_going),
      pending: num(counts.pending),
    },
    reactions: parseReactions(raw.reactions),
    comments: Array.isArray(raw.comments) ? raw.comments.map(parseComment).filter((c): c is EventComment => !!c) : [],
    permissions: parsePermissions(raw.permissions),
  };
}

// ——— Servis ———

export type EventScope = 'all' | 'upcoming' | 'past';

export interface KimGeliyoService {
  /** Benim etkinliklerim (sahibi olduklarım + davet edildiklerim), yakın olan önce. */
  listEvents(scope?: EventScope): Promise<KimGeliyoEvent[]>;
  /** Tek etkinlik; yoksa ya da göremiyorsam ApiError('event_not_found'). */
  getEvent(id: string): Promise<KimGeliyoEvent>;
  /** Yeni etkinlik; yalnızca takip ettiğim kişiler davet edilebilir. Her davetliye bildirim gider. */
  createEvent(input: NewEventInput): Promise<KimGeliyoEvent>;
  /** Yalnızca sahip. Kapanmamışsa davetlilere "iptal" bildirimi gider. */
  deleteEvent(id: string): Promise<void>;
  /** Davetli kendi yanıtını verir: Katılıyorum / Katılamıyorum (+ isteğe bağlı mazeret). */
  setRsvp(id: string, rsvp: 'going' | 'notGoing', excuse?: string | null): Promise<KimGeliyoEvent>;
  /** Saat geldikten sonra sahip: "katılıyorum" diyen kişi geldi mi? (null = işareti kaldır) */
  setAttendance(id: string, userId: string, attended: boolean | null): Promise<KimGeliyoEvent>;
  /** Yoklamayı bitirir; işaretsiz "katılıyorum"lar geldi sayılır. */
  closeEvent(id: string): Promise<KimGeliyoEvent>;
  addComment(id: string, text: string): Promise<KimGeliyoEvent>;
  deleteComment(id: string, commentId: string): Promise<KimGeliyoEvent>;
  /** Tepki aç/kapa: commentId yoksa etkinliğe, varsa yoruma. */
  toggleReaction(id: string, kind: ReactionKind, commentId?: string): Promise<KimGeliyoEvent>;
  /** Davetli, etkinlik başlayınca parolayı girer; yanlışsa ApiError('wrong_parola'). */
  submitParola(id: string, parola: string): Promise<KimGeliyoEvent>;
  /** Yalnızca sahip: etkinlik görseli (base64 JPEG). */
  setEventImage(id: string, base64Jpeg: string): Promise<KimGeliyoEvent>;
  removeEventImage(id: string): Promise<KimGeliyoEvent>;
}

export function createKimGeliyoService(deps: ApiClientDeps & { now?: () => number }): KimGeliyoService {
  const api = createApiClient(deps);
  const now = deps.now ?? Date.now;
  const enc = encodeURIComponent;

  function eventOf(res: unknown): KimGeliyoEvent {
    const e = parseEvent(isObj(res) ? res.event : null);
    if (!e) throw new ApiError('server_unavailable');
    return e;
  }

  return {
    async listEvents(scope = 'all') {
      const res = await api.request<{ events?: unknown }>('GET', `/events?scope=${scope}`);
      const list = Array.isArray(res?.events) ? res.events.map(parseEvent).filter((e): e is KimGeliyoEvent => !!e) : [];
      return list.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    },

    async getEvent(id) {
      return eventOf(await api.request('GET', `/events/${enc(id)}`));
    },

    async createEvent(input) {
      const err = validateEvent(input, now());
      if (err) throw new EventValidationError(err);
      const loc = input.location;
      const govde = {
        reason: input.reason,
        title: input.title.trim(),
        starts_at: Date.parse(input.startsAt),
        invitee_ids: [...new Set(input.inviteeIds)],
        location: loc && (loc.name.trim() || loc.address.trim()) ? { name: loc.name.trim(), address: loc.address.trim() } : null,
        details: input.details.trim(),
        notes: input.notes.trim(),
        invite_card_id: input.inviteCardId || null,
        parola: input.parola?.trim() || null,
      };
      try {
        return eventOf(await api.request('POST', '/events', govde));
      } catch (e) {
        // Sunucu bu kartı henüz tanımıyorsa istek hiçbir şey kaydetmeden reddedilir: etkinlik kartsız kurulur, kullanıcı takılmaz.
        if (!govde.invite_card_id || !(e instanceof ApiError) || e.code !== 'invalid_invite_card') throw e;
        return eventOf(await api.request('POST', '/events', { ...govde, invite_card_id: null }));
      }
    },

    async deleteEvent(id) {
      await api.request('DELETE', `/events/${enc(id)}`);
    },

    async setRsvp(id, rsvp, excuse) {
      const text = rsvp === 'notGoing' ? (excuse ?? '').trim() : '';
      return eventOf(await api.request('POST', `/events/${enc(id)}/rsvp`, { rsvp, excuse: text || null }));
    },

    async setAttendance(id, userId, attended) {
      return eventOf(await api.request('POST', `/events/${enc(id)}/attendance`, { user_id: userId, attended }));
    },

    async closeEvent(id) {
      return eventOf(await api.request('POST', `/events/${enc(id)}/close`));
    },

    async addComment(id, text) {
      const body = text.trim();
      if (!body) throw new ApiError('empty_comment');
      if (body.length > MAX_COMMENT) throw new ApiError('comment_too_long');
      return eventOf(await api.request('POST', `/events/${enc(id)}/comments`, { text: body }));
    },

    async deleteComment(id, commentId) {
      return eventOf(await api.request('DELETE', `/events/${enc(id)}/comments/${enc(commentId)}`));
    },

    async toggleReaction(id, kind, commentId) {
      if (!(REACTION_KINDS as readonly string[]).includes(kind)) throw new ApiError('invalid_reaction');
      return eventOf(await api.request('POST', `/events/${enc(id)}/reactions`, { kind, comment_id: commentId ?? null }));
    },

    async submitParola(id, parola) {
      const body = parola.trim();
      if (!body) throw new ApiError('invalid_parola');
      return eventOf(await api.request('POST', `/events/${enc(id)}/parola`, { parola: body }));
    },

    async setEventImage(id, base64Jpeg) {
      return eventOf(await api.request('PUT', `/events/${enc(id)}/image`, { data: base64Jpeg }));
    },

    async removeEventImage(id) {
      return eventOf(await api.request('DELETE', `/events/${enc(id)}/image`));
    },
  };
}

/** Konumu telefondaki harita uygulamasında açan adres (API anahtarı gerekmez). */
export function mapsUrl(loc: EventLocation): string {
  const q = [loc.name, loc.address].map((s) => s.trim()).filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/** Cevabı kaybolan oluşturma isteğinin sunucuda kurduğu etkinlik: benim, aynı tür, başlık ve saat, önceden listede olmayan. */
export function kurulanEtkinlik(
  events: readonly KimGeliyoEvent[],
  input: Pick<NewEventInput, 'reason' | 'title' | 'startsAt'>,
  oncekiler: ReadonlySet<string>,
): KimGeliyoEvent | undefined {
  return events.find(
    (e) =>
      e.myRole === 'owner' &&
      !oncekiler.has(e.id) &&
      e.reason === input.reason &&
      e.title === input.title.trim() &&
      Date.parse(e.startsAt) === Date.parse(input.startsAt),
  );
}

/** WhatsApp / paylaş menüsü için, etkinlik türüne özel davet metni (davet-metinleri.ts). */
export function inviteMessage(
  ev: Pick<KimGeliyoEvent, 'title' | 'location'> & { reason?: string; closedAt?: string | null },
  organizer: string,
  when: string,
  link?: string,
): string {
  const yer = ev.location ? [ev.location.name, ev.location.address].filter(Boolean).join(', ') : '';
  return etkinlikDavetMetni({ tur: ev.reason, kim: organizer, baslik: ev.title, tarih: when, yer, baglanti: link, bitti: !!ev.closedAt });
}
