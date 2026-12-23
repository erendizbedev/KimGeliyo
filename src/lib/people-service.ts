import { authErrorMessage } from '@/lib/errors';
import { canSeeProfileDetails, type ProfilePrivacy } from '@/lib/follow-service';
import { parseFavoriler } from '@/lib/profil-ekleri';
import { TOKEN_KEY, type KeyValueStore } from '@/lib/session-store';

/**
 * Kişi arama, takip istekleri ve bildirimler: Kim Geliyo? sunucusunda (api.kimgeliyo.com).
 *
 * Kurallar (proje sahibinin kararı):
 * - Kişi YALNIZCA kullanıcı adıyla bulunur (ad, şehir vb. ile arama yok).
 * - Takip etmek bir İSTEKTİR: karşı taraf bildirim alır, kabul ederse takip başlar; reddedebilir.
 * - Uygulamada kişisel mesaj YOK: isteğe not/mesaj eklenmez, sohbet yok.
 * - Gizlilik (canSeeProfileDetails) sunucuda uygulanır; gizli profilde kullanıcı adı null gelir.
 */

/** Bakan kişiden o kişiye takip durumu. */
export type FollowStatus = 'none' | 'requested' | 'following';

export type PersonSummary = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  /** Ayrıntılar gizliyse null (arama sonuçları hariç). */
  username: string | null;
  privacy: ProfilePrivacy;
  can_see_details: boolean;
  follow_status: FollowStatus;
  follows_me: boolean;
};

export type PersonView = PersonSummary & {
  bio: string | null;
  /** Şehir ve sevdiği etkinlikler (bio gibi yalnızca ayrıntıları görebilene; eski sunucuda yok). */
  city: string | null;
  favorite_reasons: string[];
  followers_count: number | null;
  following_count: number | null;
};

export type FollowRequest = PersonSummary & { requested_at: number };

export type NotificationType =
  | 'follow_request'
  | 'follow_accepted'
  | 'event_invite'
  | 'event_rsvp'
  | 'event_cancelled'
  | 'event_closed'
  | 'event_comment'
  | 'event_reaction';

/** Bildirimin etkinliği; etkinlik silindiyse id null (başlık yine gelir). */
export type NotificationEvent = { id: string | null; title: string };

export type AppNotification = {
  id: string;
  /** Bilinmeyen türler de gelebilir; arayüz yalnızca bildiklerini gösterir. */
  type: NotificationType | string;
  created_at: number;
  read: boolean;
  user: PersonSummary | null;
  event: NotificationEvent | null;
  /** event_rsvp için verilen yanıt. */
  rsvp: 'going' | 'notGoing' | null;
  /** event_reaction için tepki türü (heart | like | eyes). */
  reaction?: string | null;
  /** Sunucunun hazırladığı metin (event_reaction). */
  text?: string | null;
};

const REACTION_VERBS: Record<string, string> = {
  heart: 'kalp bıraktı ❤️',
  like: 'beğendi 👍',
  eyes: 'göz attı 👀',
};

export type NotificationList = { notifications: AppNotification[]; unread: number };

export type PeopleErrorCode =
  | 'not_signed_in'
  | 'cannot_follow_self'
  | 'user_not_found'
  | 'request_not_found'
  | 'invalid_privacy'
  | 'notification_not_found'
  | 'too_many_requests'
  | 'network_error'
  | 'timeout'
  | 'server_unavailable';

/** Sunucu hata kodu → uygulamadaki kod. Sunucunun 'too_many_attempts' kodu burada 'too_many_requests' olur. */
const SERVER_CODES: Record<string, PeopleErrorCode> = {
  not_signed_in: 'not_signed_in',
  cannot_follow_self: 'cannot_follow_self',
  user_not_found: 'user_not_found',
  request_not_found: 'request_not_found',
  invalid_privacy: 'invalid_privacy',
  notification_not_found: 'notification_not_found',
  too_many_attempts: 'too_many_requests',
};

/** Hata; `message` kullanıcıya gösterilecek Türkçe metindir. */
export class PeopleError extends Error {
  readonly code: PeopleErrorCode;
  readonly retryAfterMs?: number;
  constructor(code: PeopleErrorCode, retryAfterMs?: number) {
    super(authErrorMessage({ code, retryAfterMs }));
    this.name = 'PeopleError';
    this.code = code;
    this.retryAfterMs = retryAfterMs;
  }
}

/** Kullanıcı adı aramasında en az / en çok karakter (sunucuyla aynı). */
export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 20;

/** Arama kutusundaki metni kullanıcı adına çevirir: boşluk ve baştaki "@" atılır, küçük harf yapılır. */
export function normalizeSearchQuery(raw: string): string {
  return raw.trim().replace(/^@+/, '').trim().toLocaleLowerCase('en-US');
}

/** Bu metinle sunucuya sorulur mu? (2-20 karakter) */
export function isSearchableQuery(raw: string): boolean {
  const q = normalizeSearchQuery(raw);
  return q.length >= SEARCH_MIN_LENGTH && q.length <= SEARCH_MAX_LENGTH;
}

/** Takip butonuna basınca ne olur: istek gönder, isteği geri al ya da takibi bırak. */
export function followActionFor(status: FollowStatus): 'follow' | 'cancel' | 'unfollow' {
  if (status === 'requested') return 'cancel';
  if (status === 'following') return 'unfollow';
  return 'follow';
}

export const FOLLOW_BUTTON_LABELS: Record<FollowStatus, string> = {
  none: 'Takip et',
  requested: 'İstek gönderildi',
  following: 'Takiptesin ✓',
};

/** Listede adın altındaki yazı: kullanıcı adı ya da (ayrıntılar gizliyse) "🔒 Gizli profil". Arama sonuçlarında da aynı kural. */
export function personSubtitle(p: Pick<PersonSummary, 'username' | 'can_see_details'>): string {
  if (!p.can_see_details) return '🔒 Gizli profil';
  return p.username ? `@${p.username}` : '';
}

/** Bildirim satırının metni; bilinmeyen tür ya da kişisi olmayan bildirim için null. */
export function notificationText(n: AppNotification): string | null {
  const name = n.user?.full_name?.trim();
  if (!name) return null;
  const title = n.event?.title?.trim();
  // "Kahve" etkinliğine / bir etkinliğe; "Kahve" etkinliğini / bir etkinliği
  const toEv = title ? `"${title}" etkinliğine` : 'bir etkinliğe';
  const ofEv = title ? `"${title}" etkinliğini` : 'bir etkinliği';
  switch (n.type) {
    case 'follow_request':
      return `${name} seni takip etmek istiyor`;
    case 'follow_accepted':
      return `${name} takip isteğini kabul etti`;
    case 'event_invite':
      return `${name} seni ${toEv} davet etti`;
    case 'event_rsvp':
      if (n.rsvp === 'going') return `${name} ${toEv} katılıyor`;
      if (n.rsvp === 'notGoing') return `${name} ${toEv} katılamıyor`;
      return `${name} ${toEv} yanıt verdi`;
    case 'event_cancelled':
      return `${name} ${ofEv} iptal etti`;
    case 'event_closed':
      return `${name} ${ofEv} kapattı; yorumlar açıldı`;
    case 'event_comment':
      return `${name} ${toEv} yorum yazdı`;
    case 'event_reaction': {
      const text = n.text?.trim();
      if (text) return text;
      const verb = n.reaction ? REACTION_VERBS[n.reaction] : undefined;
      return verb ? `${name} ${verb}` : `${name} ${toEv} tepki bıraktı`;
    }
    default:
      return null;
  }
}

/** Bildirime dokununca açılacak etkinlik (etkinlik bildirimi değilse ya da etkinlik silindiyse null). */
export function notificationEventId(n: AppNotification): string | null {
  return n.type.startsWith('event_') ? (n.event?.id ?? null) : null;
}

/**
 * Takip durumu değişince kişinin kaydını günceller; ayrıntıları görme hakkı aynı gizlilik
 * kuralıyla (canSeeProfileDetails) yeniden hesaplanır. Gizli profil takip edilse de açılmaz.
 */
export function withFollowStatus<T extends PersonSummary>(p: T, status: FollowStatus, viewerId: string): T {
  return { ...p, follow_status: status, can_see_details: canSeeProfileDetails(viewerId, p.id, p.privacy, status === 'following') };
}

/** Bildirim zamanı: "az önce", "5 dk önce", "3 sa önce", "2 gün önce" ya da tarih. */
export function timeAgo(at: number, now = Date.now()): string {
  if (!at) return '';
  const min = Math.floor(Math.max(0, now - at) / 60_000);
  if (min < 1) return 'az önce';
  if (min < 60) return `${min} dk önce`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} sa önce`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} gün önce`;
  return new Date(at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}

// ——— Sunucu cevabını doğrulama (bozuk satırlar atılır) ———

const PRIVACIES: readonly string[] = ['public', 'followers', 'private'];
const STATUSES: readonly string[] = ['none', 'requested', 'following'];

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object';
}

export function parsePerson(raw: unknown): PersonSummary | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || !raw.id) return null;
  const privacy = PRIVACIES.includes(raw.privacy as string) ? (raw.privacy as ProfilePrivacy) : 'private';
  return {
    id: raw.id,
    full_name: typeof raw.full_name === 'string' && raw.full_name.trim() ? raw.full_name : 'Kim Geliyo üyesi',
    avatar_url: typeof raw.avatar_url === 'string' && raw.avatar_url ? raw.avatar_url : null,
    username: typeof raw.username === 'string' && raw.username ? raw.username : null,
    privacy,
    can_see_details: raw.can_see_details === true,
    follow_status: STATUSES.includes(raw.follow_status as string) ? (raw.follow_status as FollowStatus) : 'none',
    follows_me: raw.follows_me === true,
  };
}

function parsePersonView(raw: unknown): PersonView | null {
  const p = parsePerson(raw);
  if (!p || !isObj(raw)) return null;
  const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
  return {
    ...p,
    bio: typeof raw.bio === 'string' && raw.bio ? raw.bio : null,
    city: typeof raw.city === 'string' && raw.city ? raw.city : null,
    favorite_reasons: parseFavoriler(raw.favorite_reasons),
    followers_count: count(raw.followers_count),
    following_count: count(raw.following_count),
  };
}

function parseList(raw: unknown): PersonSummary[] {
  return Array.isArray(raw) ? raw.map(parsePerson).filter((p): p is PersonSummary => !!p) : [];
}

/** Zaman damgası (ms). Saniye gelirse (1e12'den küçük) ms'ye çevrilir; tarih metni de okunur. */
export function toTime(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v < 1e12 ? v * 1000 : v;
  if (typeof v === 'string') {
    const t = Date.parse(v);
    if (!Number.isNaN(t)) return t;
  }
  return 0;
}

function parseNotification(raw: unknown): AppNotification | null {
  if (!isObj(raw) || (typeof raw.id !== 'string' && typeof raw.id !== 'number')) return null;
  return {
    id: String(raw.id),
    type: typeof raw.type === 'string' ? raw.type : 'unknown',
    created_at: toTime(raw.created_at),
    read: raw.read === true,
    user: raw.user == null ? null : parsePerson(raw.user),
    event: isObj(raw.event)
      ? {
          id: typeof raw.event.id === 'string' && raw.event.id ? raw.event.id : null,
          title: typeof raw.event.title === 'string' ? raw.event.title : '',
        }
      : null,
    rsvp: raw.rsvp === 'going' || raw.rsvp === 'notGoing' ? raw.rsvp : null,
    reaction: typeof raw.reaction === 'string' ? raw.reaction : null,
    text: typeof raw.text === 'string' ? raw.text : null,
  };
}

// ——— Servis ———

export type PeopleServiceDeps = {
  baseUrl: string;
  /** Oturum anahtarının durduğu yer (remote-auth-service ile aynı). */
  store: KeyValueStore;
  fetch: typeof fetch;
  timeoutMs?: number;
  /** Sunucu 401 dönünce (oturum düşmüş): uygulama oturumu kapatır. */
  onUnauthorized?: () => void;
};

export interface PeopleService {
  /** Yalnızca kullanıcı adıyla arama. 2 karakterden kısa ya da 20'den uzun metinde sunucuya sorulmaz, boş döner. */
  search(query: string): Promise<PersonSummary[]>;
  getPerson(id: string): Promise<PersonView>;
  /** Takip isteği gönderir (karşı taraf kabul edince takip başlar). */
  follow(id: string): Promise<FollowStatus>;
  /** Bekleyen isteği geri alır ya da takibi bırakır. */
  unfollow(id: string): Promise<FollowStatus>;
  listFollowRequests(): Promise<FollowRequest[]>;
  acceptRequest(requesterId: string): Promise<void>;
  rejectRequest(requesterId: string): Promise<void>;
  removeFollower(id: string): Promise<void>;
  listFollowing(): Promise<PersonSummary[]>;
  listFollowers(): Promise<PersonSummary[]>;
  listNotifications(): Promise<NotificationList>;
  markNotificationsRead(): Promise<void>;
  /** Tek bildirimi okundu yapar. */
  markNotificationRead(id: string): Promise<void>;
  getPrivacy(): Promise<ProfilePrivacy>;
  setPrivacy(privacy: ProfilePrivacy): Promise<ProfilePrivacy>;
}

export function createPeopleService(deps: PeopleServiceDeps): PeopleService {
  const base = deps.baseUrl.replace(/\/+$/, '');
  const timeoutMs = deps.timeoutMs ?? 15_000;

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = await deps.store.getItem(TOKEN_KEY);
    if (!token) throw new PeopleError('not_signed_in');
    const headers: Record<string, string> = { Accept: 'application/json', Authorization: `Bearer ${token}` };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    let res: Response;
    try {
      res = await deps.fetch(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      // İnternet yok, sunucuya ulaşılamadı ya da süre doldu.
      clearTimeout(timer);
      throw new PeopleError(timedOut ? 'timeout' : 'network_error');
    }
    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      // Süre cevabın gövdesini de kapsar: bağlantı ortada donarsa ekran sonsuza dek beklemez.
      if (timedOut) throw new PeopleError('timeout');
      data = null;
    } finally {
      clearTimeout(timer);
    }
    if (res.ok) return data as T;
    const { error, retryAfterMs } = (isObj(data) ? data : {}) as { error?: unknown; retryAfterMs?: unknown };
    const code = (typeof error === 'string' && SERVER_CODES[error]) || (res.status === 401 ? 'not_signed_in' : 'server_unavailable');
    // Yalnızca isteği gönderen oturum hâlâ açıksa kapatılır (yeni girilen oturum eski 401 ile kapanmasın).
    if (code === 'not_signed_in' && (await deps.store.getItem(TOKEN_KEY).catch(() => null)) === token) deps.onUnauthorized?.();
    let wait: number | undefined = typeof retryAfterMs === 'number' ? retryAfterMs : undefined;
    if (wait === undefined) {
      const header = res.headers?.get?.('Retry-After');
      const sec = header ? Number(header) : NaN;
      if (Number.isFinite(sec) && sec >= 0) wait = sec * 1000;
    }
    throw new PeopleError(code, wait);
  }

  const enc = encodeURIComponent;

  function status(v: unknown): FollowStatus {
    const s = isObj(v) ? v.follow_status : undefined;
    return STATUSES.includes(s as string) ? (s as FollowStatus) : 'none';
  }

  async function privacyOf(res: unknown): Promise<ProfilePrivacy> {
    const p = isObj(res) && isObj(res.user) ? res.user.privacy : undefined;
    if (!PRIVACIES.includes(p as string)) throw new PeopleError('server_unavailable');
    return p as ProfilePrivacy;
  }

  return {
    async search(query) {
      if (!isSearchableQuery(query)) return [];
      const q = normalizeSearchQuery(query);
      const res = await request<{ users?: unknown }>('GET', `/users/search?q=${enc(q)}`);
      return parseList(res?.users);
    },

    async getPerson(id) {
      const res = await request<{ user?: unknown }>('GET', `/users/${enc(id)}`);
      const p = parsePersonView(res?.user);
      if (!p) throw new PeopleError('server_unavailable');
      return p;
    },

    async follow(id) {
      return status(await request('POST', `/users/${enc(id)}/follow`));
    },

    async unfollow(id) {
      return status(await request('DELETE', `/users/${enc(id)}/follow`));
    },

    async listFollowRequests() {
      const res = await request<{ requests?: unknown }>('GET', '/me/follow-requests');
      if (!Array.isArray(res?.requests)) return [];
      return res.requests
        .map((r): FollowRequest | null => {
          const p = parsePerson(r);
          return p ? { ...p, requested_at: toTime(isObj(r) ? r.requested_at : undefined) } : null;
        })
        .filter((r): r is FollowRequest => !!r);
    },

    async acceptRequest(requesterId) {
      await request('POST', `/me/follow-requests/${enc(requesterId)}/accept`);
    },

    async rejectRequest(requesterId) {
      await request('POST', `/me/follow-requests/${enc(requesterId)}/reject`);
    },

    async removeFollower(id) {
      await request('DELETE', `/me/followers/${enc(id)}`);
    },

    async listFollowing() {
      return parseList((await request<{ users?: unknown }>('GET', '/me/following'))?.users);
    },

    async listFollowers() {
      return parseList((await request<{ users?: unknown }>('GET', '/me/followers'))?.users);
    },

    async listNotifications() {
      const res = await request<{ notifications?: unknown; unread?: unknown }>('GET', '/me/notifications');
      const notifications = Array.isArray(res?.notifications)
        ? res.notifications.map(parseNotification).filter((n): n is AppNotification => !!n)
        : [];
      const unread =
        typeof res?.unread === 'number' && Number.isFinite(res.unread) && res.unread >= 0
          ? res.unread
          : notifications.filter((n) => !n.read).length;
      return { notifications, unread };
    },

    async markNotificationsRead() {
      await request('POST', '/me/notifications/read');
    },

    async markNotificationRead(id) {
      await request('POST', `/me/notifications/${enc(id)}/read`);
    },

    async getPrivacy() {
      return privacyOf(await request('GET', '/auth/me'));
    },

    async setPrivacy(privacy) {
      if (!PRIVACIES.includes(privacy)) throw new PeopleError('invalid_privacy');
      return privacyOf(await request('PATCH', '/auth/me', { privacy }));
    },
  };
}
