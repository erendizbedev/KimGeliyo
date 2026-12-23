import { describe, expect, it } from '@jest/globals';

import { errorToMessage, NETWORK_ERROR_MESSAGE, TIMEOUT_MESSAGE } from '@/lib/errors';
import {
  createPeopleService,
  followActionFor,
  FOLLOW_BUTTON_LABELS,
  isSearchableQuery,
  normalizeSearchQuery,
  notificationEventId,
  notificationText,
  parsePerson,
  PeopleError,
  personSubtitle,
  timeAgo,
  toTime,
  withFollowStatus,
  type AppNotification,
  type PersonSummary,
} from '@/lib/people-service';
import { TOKEN_KEY, type KeyValueStore } from '@/lib/session-store';

const BASE = 'https://api.test';
const TOKEN = 'anahtar-xxxxxxxxxxxxxxxxxxxx';

function memoryStore(token: string | null = TOKEN): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  if (token) data.set(TOKEN_KEY, token);
  return {
    data,
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      data.set(k, v);
    },
    removeItem: async (k) => {
      data.delete(k);
    },
  };
}

type Call = { method: string; path: string; auth: string | undefined; body: unknown };
type Reply = { status: number; body?: unknown; headers?: Record<string, string> } | 'offline' | 'hang' | 'bad-json';

/** Her isteği kaydeden, sırayla verilen cevapları dönen sahte fetch. */
function fakeFetch(replies: Reply[] | ((call: Call) => Reply)) {
  const calls: Call[] = [];
  const fetch = (async (url: string, init?: RequestInit) => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const call: Call = {
      method: String(init?.method),
      path: url.replace(BASE, ''),
      auth: headers.Authorization,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    };
    calls.push(call);
    const reply = typeof replies === 'function' ? replies(call) : (replies.shift() ?? { status: 200, body: {} });
    if (reply === 'offline') throw new TypeError('Network request failed');
    if (reply === 'hang') {
      return new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
      });
    }
    const h = reply === 'bad-json' ? {} : (reply.headers ?? {});
    return {
      ok: reply === 'bad-json' ? false : reply.status < 300,
      status: reply === 'bad-json' ? 502 : reply.status,
      headers: { get: (k: string) => h[k] ?? null },
      json: async () => {
        if (reply === 'bad-json') throw new SyntaxError('Unexpected token <');
        return reply.body;
      },
    } as unknown as Response;
  }) as unknown as typeof globalThis.fetch;
  return { fetch, calls };
}

function make(replies: Reply[] | ((call: Call) => Reply), opts: { token?: string | null; timeoutMs?: number; onUnauthorized?: () => void } = {}) {
  const { fetch, calls } = fakeFetch(replies);
  const store = memoryStore(opts.token === undefined ? TOKEN : opts.token);
  const svc = createPeopleService({ baseUrl: `${BASE}/`, store, fetch, timeoutMs: opts.timeoutMs, onUnauthorized: opts.onUnauthorized });
  return { svc, calls, store };
}

const person = (over: Partial<PersonSummary> = {}): PersonSummary => ({
  id: 'u2',
  full_name: 'Ayşe Yılmaz',
  avatar_url: null,
  username: 'ayse',
  privacy: 'public',
  can_see_details: true,
  follow_status: 'none',
  follows_me: false,
  ...over,
});

async function codeOf(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
  } catch (e) {
    return (e as PeopleError).code;
  }
  return undefined;
}

describe('arama yalnızca kullanıcı adıyla', () => {
  it('baştaki @ ve boşluklar atılır, küçük harfe çevrilir', () => {
    expect(normalizeSearchQuery('  @Fatih ')).toBe('fatih');
    expect(normalizeSearchQuery('@@ayse')).toBe('ayse');
    expect(normalizeSearchQuery('ali@veli')).toBe('ali@veli');
  });

  it('en az 2, en fazla 20 karakter', () => {
    expect(isSearchableQuery('@a')).toBe(false);
    expect(isSearchableQuery('ab')).toBe(true);
    expect(isSearchableQuery('@ab')).toBe(true);
    expect(isSearchableQuery('a'.repeat(20))).toBe(true);
    expect(isSearchableQuery('a'.repeat(21))).toBe(false);
    expect(isSearchableQuery('   ')).toBe(false);
  });

  it('kısa ya da uzun metinde sunucuya hiç sorulmaz', async () => {
    const { svc, calls } = make([]);
    expect(await svc.search('a')).toEqual([]);
    expect(await svc.search('@')).toEqual([]);
    expect(await svc.search('@x')).toEqual([]);
    expect(await svc.search('x'.repeat(21))).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it('GET /users/search?q= ile @ atılmış kullanıcı adı gönderilir, oturum anahtarıyla', async () => {
    const { svc, calls } = make([{ status: 200, body: { users: [person(), person({ id: 'u3', username: 'ayseg' })] } }]);
    const users = await svc.search(' @Ayse ');
    expect(users.map((u) => u.id)).toEqual(['u2', 'u3']);
    expect(calls).toEqual([{ method: 'GET', path: '/users/search?q=ayse', auth: `Bearer ${TOKEN}`, body: undefined }]);
  });

  it('özel karakterler adrese kodlanarak yazılır', async () => {
    const { svc, calls } = make([{ status: 200, body: { users: [] } }]);
    await svc.search('a&b=c');
    expect(calls[0].path).toBe('/users/search?q=a%26b%3Dc');
  });

  it('bozuk satırlar atılır; eksik alanlar güvenli değerle dolar', async () => {
    const { svc } = make([
      { status: 200, body: { users: [null, { id: '' }, { full_name: 'Kimliksiz' }, { id: 'u9', privacy: 'tuhaf', follow_status: 'x' }] } },
    ]);
    const users = await svc.search('ay');
    expect(users).toEqual([
      {
        id: 'u9',
        full_name: 'Kim Geliyo üyesi',
        avatar_url: null,
        username: null,
        privacy: 'private',
        can_see_details: false,
        follow_status: 'none',
        follows_me: false,
      },
    ]);
  });

  it('cevapta liste yoksa boş döner', async () => {
    const { svc } = make([{ status: 200, body: {} }]);
    expect(await svc.search('ay')).toEqual([]);
  });
});

describe('profil ve takip', () => {
  it('GET /users/:id profil görünümünü döner', async () => {
    const { svc, calls } = make([
      { status: 200, body: { user: { ...person(), bio: 'Kahve sever', followers_count: 3, following_count: 5 } } },
    ]);
    const p = await svc.getPerson('u2');
    expect(p).toMatchObject({ id: 'u2', bio: 'Kahve sever', followers_count: 3, following_count: 5 });
    expect(calls[0]).toMatchObject({ method: 'GET', path: '/users/u2' });
  });

  it('gizli profilde ayrıntılar null gelir', async () => {
    const { svc } = make([
      {
        status: 200,
        body: { user: { ...person({ privacy: 'private', can_see_details: false, username: null }), bio: null, followers_count: null, following_count: null } },
      },
    ]);
    expect(await svc.getPerson('u2')).toMatchObject({ username: null, bio: null, followers_count: null, following_count: null, can_see_details: false });
  });

  it('kimlik adrese kodlanır; bulunamayan kişi user_not_found', async () => {
    const { svc, calls } = make([{ status: 404, body: { error: 'user_not_found' } }]);
    const err = await svc.getPerson('a/b').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PeopleError);
    expect((err as PeopleError).code).toBe('user_not_found');
    expect((err as PeopleError).message).toBe('Bu kişi bulunamadı. Hesabını kapatmış olabilir.');
    expect(calls[0].path).toBe('/users/a%2Fb');
  });

  it('bozuk profil cevabı server_unavailable', async () => {
    const { svc } = make([{ status: 200, body: { user: { nope: true } } }]);
    expect(await codeOf(svc.getPerson('u2'))).toBe('server_unavailable');
  });

  it('takip et bir İSTEKTİR: POST /users/:id/follow → requested; mesaj/not gönderilmez', async () => {
    const { svc, calls } = make([{ status: 200, body: { follow_status: 'requested' } }]);
    expect(await svc.follow('u2')).toBe('requested');
    expect(calls[0]).toEqual({ method: 'POST', path: '/users/u2/follow', auth: `Bearer ${TOKEN}`, body: undefined });
  });

  it('isteği geri al / takibi bırak: DELETE /users/:id/follow → none', async () => {
    const { svc, calls } = make([{ status: 200, body: { follow_status: 'none' } }]);
    expect(await svc.unfollow('u2')).toBe('none');
    expect(calls[0]).toMatchObject({ method: 'DELETE', path: '/users/u2/follow' });
  });

  it('bilinmeyen takip durumu none sayılır', async () => {
    const { svc } = make([{ status: 200, body: { follow_status: 'garip' } }]);
    expect(await svc.follow('u2')).toBe('none');
  });

  it('kendini takip edemezsin', async () => {
    const { svc } = make([{ status: 400, body: { error: 'cannot_follow_self' } }]);
    const err = (await svc.follow('me').catch((e: unknown) => e)) as PeopleError;
    expect(err.code).toBe('cannot_follow_self');
    expect(err.message).toBe('Kendini takip edemezsin.');
  });

  it('çok sık istek: 429, bekleme süresi Retry-After başlığından', async () => {
    const { svc } = make([{ status: 429, body: { error: 'too_many_attempts' }, headers: { 'Retry-After': '90' } }]);
    const err = (await svc.follow('u2').catch((e: unknown) => e)) as PeopleError;
    expect(err.code).toBe('too_many_requests');
    expect(err.retryAfterMs).toBe(90_000);
    expect(err.message).toBe('Çok sık denedin. 2 dakika sonra tekrar dene.');
  });

  it('aynı kişiye 24 saatte 3 istek sınırı: uzun bekleme saat olarak yazılır', async () => {
    const { svc } = make([{ status: 429, body: { error: 'too_many_attempts', retryAfterMs: 23 * 3_600_000 + 1000 } }]);
    const err = (await svc.follow('u2').catch((e: unknown) => e)) as PeopleError;
    expect(err.code).toBe('too_many_requests');
    expect(err.message).toBe('Çok sık denedin. 24 saat sonra tekrar dene.');
  });

  it('arama sınırı (saatte 300): 429 Türkçe metinle döner', async () => {
    const { svc } = make([{ status: 429, body: { error: 'too_many_attempts' }, headers: { 'Retry-After': '1800' } }]);
    const err = (await svc.search('ayse').catch((e: unknown) => e)) as PeopleError;
    expect(err).toBeInstanceOf(PeopleError);
    expect(err.code).toBe('too_many_requests');
    expect(err.message).toBe('Çok sık denedin. 30 dakika sonra tekrar dene.');
    expect(errorToMessage(err, 'Arama yapılamadı. Tekrar dene.')).toBe('Çok sık denedin. 30 dakika sonra tekrar dene.');
  });

  it('429 gövdesinde retryAfterMs varsa o kullanılır', async () => {
    const { svc } = make([{ status: 429, body: { error: 'too_many_attempts', retryAfterMs: 5000 } }]);
    const err = (await svc.follow('u2').catch((e: unknown) => e)) as PeopleError;
    expect(err.retryAfterMs).toBe(5000);
    expect(err.message).toBe('Çok sık denedin. 5 saniye sonra tekrar dene.');
  });
});

describe('gelen istekler, takipçiler, takip edilenler', () => {
  it('GET /me/follow-requests: requested_at ile', async () => {
    const { svc, calls } = make([{ status: 200, body: { requests: [{ ...person(), requested_at: 1_765_000_000_000 }, { bozuk: 1 }] } }]);
    const list = await svc.listFollowRequests();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: 'u2', requested_at: 1_765_000_000_000 });
    expect(calls[0]).toMatchObject({ method: 'GET', path: '/me/follow-requests' });
  });

  it('istek listesi yoksa boş', async () => {
    const { svc } = make([{ status: 200, body: {} }]);
    expect(await svc.listFollowRequests()).toEqual([]);
  });

  it('kabul et ve reddet: istekte bulunanın kimliğiyle', async () => {
    const { svc, calls } = make([
      { status: 200, body: { ok: true } },
      { status: 200, body: { ok: true } },
    ]);
    await svc.acceptRequest('u2');
    await svc.rejectRequest('u3');
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['POST /me/follow-requests/u2/accept', 'POST /me/follow-requests/u3/reject']);
  });

  it('artık olmayan istek: request_not_found', async () => {
    const { svc } = make([{ status: 404, body: { error: 'request_not_found' } }]);
    const err = (await svc.acceptRequest('u2').catch((e: unknown) => e)) as PeopleError;
    expect(err.code).toBe('request_not_found');
    expect(errorToMessage(err)).toBe('Bu istek artık yok. Geri alınmış ya da zaten yanıtlanmış olabilir.');
  });

  it('takipçi çıkarma: DELETE /me/followers/:id', async () => {
    const { svc, calls } = make([{ status: 200, body: { ok: true } }]);
    await svc.removeFollower('u5');
    expect(calls[0]).toMatchObject({ method: 'DELETE', path: '/me/followers/u5' });
  });

  it('GET /me/following ve /me/followers', async () => {
    const { svc, calls } = make([
      { status: 200, body: { users: [person({ follow_status: 'following' })] } },
      { status: 200, body: { users: [person({ id: 'u7', follows_me: true })] } },
    ]);
    expect((await svc.listFollowing()).map((u) => u.follow_status)).toEqual(['following']);
    expect((await svc.listFollowers()).map((u) => [u.id, u.follows_me])).toEqual([['u7', true]]);
    expect(calls.map((c) => c.path)).toEqual(['/me/following', '/me/followers']);
  });
});

describe('bildirimler', () => {
  it('GET /me/notifications: liste ve okunmamış sayısı', async () => {
    const { svc } = make([
      {
        status: 200,
        body: {
          notifications: [
            { id: 'n1', type: 'follow_request', created_at: 1_765_000_000_000, read: false, user: person() },
            { id: 2, type: 'follow_accepted', created_at: 1_765_000_000, read: true, user: person({ id: 'u3' }) },
            { type: 'kayıp' },
          ],
          unread: 1,
        },
      },
    ]);
    const res = await svc.listNotifications();
    expect(res.unread).toBe(1);
    expect(res.notifications.map((n) => [n.id, n.type, n.read])).toEqual([
      ['n1', 'follow_request', false],
      ['2', 'follow_accepted', true],
    ]);
    // Saniye olarak gelen zaman ms'ye çevrilir.
    expect(res.notifications[1].created_at).toBe(1_765_000_000_000);
  });

  it('tepki bildiriminde tepkinin türü ve sunucunun metni okunur', async () => {
    const { svc } = make([{ status: 200, body: { notifications: [{ id: 'n9', type: 'event_reaction', created_at: 1, reaction: 'heart', text: 'x' }], unread: 1 } }]);
    expect((await svc.listNotifications()).notifications[0]).toMatchObject({ reaction: 'heart', text: 'x' });
  });

  it('okunmamış sayısı gelmezse listeden sayılır', async () => {
    const { svc } = make([
      {
        status: 200,
        body: {
          notifications: [
            { id: 'a', type: 'follow_request', created_at: 1, read: false, user: null },
            { id: 'b', type: 'follow_request', created_at: 1, read: false, user: person() },
          ],
        },
      },
    ]);
    expect((await svc.listNotifications()).unread).toBe(2);
  });

  it('hepsini okundu yap: POST /me/notifications/read', async () => {
    const { svc, calls } = make([{ status: 200, body: { ok: true } }]);
    await svc.markNotificationsRead();
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/me/notifications/read' });
  });

  it('tek bildirimi okundu yap: POST /me/notifications/:id/read; yoksa notification_not_found', async () => {
    const { svc, calls } = make([{ status: 200, body: { ok: true } }, { status: 404, body: { error: 'notification_not_found' } }]);
    await svc.markNotificationRead('n 1');
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/me/notifications/n%201/read', auth: `Bearer ${TOKEN}` });
    const err = (await svc.markNotificationRead('yok').catch((e: unknown) => e)) as PeopleError;
    expect(err.code).toBe('notification_not_found');
    expect(err.message).toBe('Bu bildirim artık yok.');
  });

  it('etkinlik bildirimleri: etkinlik ve yanıt okunur; silinmiş etkinlikte kimlik null', async () => {
    const { svc } = make([
      {
        status: 200,
        body: {
          notifications: [
            { id: 'n1', type: 'event_invite', created_at: 1_765_000_000_000, read: false, user: person(), event: { id: 'e1', title: 'Kahve' } },
            { id: 'n2', type: 'event_rsvp', created_at: 1_765_000_000_000, read: false, user: person(), event: { id: 'e1', title: 'Kahve' }, rsvp: 'notGoing' },
            { id: 'n3', type: 'event_cancelled', created_at: 1_765_000_000_000, read: true, user: person(), event: { id: null, title: 'Maç' } },
            { id: 'n4', type: 'follow_request', created_at: 1_765_000_000_000, read: true, user: person() },
          ],
          unread: 2,
        },
      },
    ]);
    const [inv, rsvp, cancelled, follow] = (await svc.listNotifications()).notifications;
    expect(inv.event).toEqual({ id: 'e1', title: 'Kahve' });
    expect(rsvp.rsvp).toBe('notGoing');
    expect(cancelled.event).toEqual({ id: null, title: 'Maç' });
    expect(follow).toMatchObject({ event: null, rsvp: null });
    // Dokununca açılacak etkinlik: silinmişse hiçbir şey açılmaz.
    expect(notificationEventId(inv)).toBe('e1');
    expect(notificationEventId(cancelled)).toBeNull();
    expect(notificationEventId(follow)).toBeNull();
  });

  it('etkinlik bildirim metinleri Türkçe', () => {
    const n = (type: string, rsvp: AppNotification['rsvp'] = null, title = 'Kahve'): AppNotification => ({
      id: '1',
      type,
      created_at: 0,
      read: false,
      user: person(),
      event: { id: 'e1', title },
      rsvp,
    });
    expect(notificationText(n('event_invite'))).toBe('Ayşe Yılmaz seni "Kahve" etkinliğine davet etti');
    expect(notificationText(n('event_rsvp', 'going'))).toBe('Ayşe Yılmaz "Kahve" etkinliğine katılıyor');
    expect(notificationText(n('event_rsvp', 'notGoing'))).toBe('Ayşe Yılmaz "Kahve" etkinliğine katılamıyor');
    expect(notificationText(n('event_rsvp'))).toBe('Ayşe Yılmaz "Kahve" etkinliğine yanıt verdi');
    expect(notificationText(n('event_cancelled'))).toBe('Ayşe Yılmaz "Kahve" etkinliğini iptal etti');
    expect(notificationText(n('event_closed'))).toBe('Ayşe Yılmaz "Kahve" etkinliğini kapattı; yorumlar açıldı');
    expect(notificationText(n('event_comment'))).toBe('Ayşe Yılmaz "Kahve" etkinliğine yorum yazdı');
    expect(notificationText({ ...n('event_reaction'), text: 'Ali kalp bıraktı ❤️' })).toBe('Ali kalp bıraktı ❤️');
    expect(notificationText({ ...n('event_reaction'), reaction: 'like' })).toBe('Ayşe Yılmaz beğendi 👍');
    expect(notificationText(n('event_invite', null, ''))).toBe('Ayşe Yılmaz seni bir etkinliğe davet etti');
    expect(notificationText(n('event_cancelled', null, ' '))).toBe('Ayşe Yılmaz bir etkinliği iptal etti');
  });

  it('bildirim metinleri Türkçe; bilinmeyen tür gösterilmez', () => {
    const n = (type: string, user: PersonSummary | null = person()): AppNotification => ({ id: '1', type, created_at: 0, read: false, user, event: null, rsvp: null });
    expect(notificationText(n('follow_request'))).toBe('Ayşe Yılmaz seni takip etmek istiyor');
    expect(notificationText(n('follow_accepted'))).toBe('Ayşe Yılmaz takip isteğini kabul etti');
    expect(notificationText(n('message'))).toBeNull();
    expect(notificationText(n('follow_request', null))).toBeNull();
  });
});

describe('gizlilik ayarı sunucuda', () => {
  it('GET /auth/me içinden okunur', async () => {
    const { svc, calls } = make([{ status: 200, body: { user: { id: 'me', privacy: 'followers' } } }]);
    expect(await svc.getPrivacy()).toBe('followers');
    expect(calls[0]).toMatchObject({ method: 'GET', path: '/auth/me' });
  });

  it('PATCH /auth/me {privacy} ile kaydedilir', async () => {
    const { svc, calls } = make([{ status: 200, body: { user: { id: 'me', privacy: 'private' } } }]);
    expect(await svc.setPrivacy('private')).toBe('private');
    expect(calls[0]).toEqual({ method: 'PATCH', path: '/auth/me', auth: `Bearer ${TOKEN}`, body: { privacy: 'private' } });
  });

  it('geçersiz seçim sunucuya gitmez; sunucu reddederse invalid_privacy', async () => {
    const { svc, calls } = make([{ status: 400, body: { error: 'invalid_privacy' } }]);
    expect(await codeOf(svc.setPrivacy('herkes' as never))).toBe('invalid_privacy');
    expect(calls).toHaveLength(0);
    expect(await codeOf(svc.setPrivacy('public'))).toBe('invalid_privacy');
  });

  it('cevapta gizlilik yoksa server_unavailable', async () => {
    const { svc } = make([{ status: 200, body: { user: { id: 'me' } } }]);
    expect(await codeOf(svc.getPrivacy())).toBe('server_unavailable');
  });
});

describe('oturum anahtarı ve bağlantı hataları', () => {
  it('anahtar yoksa istek atılmaz: not_signed_in', async () => {
    const { svc, calls } = make([], { token: null });
    expect(await codeOf(svc.listFollowing())).toBe('not_signed_in');
    expect(await codeOf(svc.search('ayse'))).toBe('not_signed_in');
    expect(calls).toHaveLength(0);
  });

  it('anahtar her istekte Authorization başlığında; çıkıştan sonra okunmaz', async () => {
    const { svc, calls, store } = make(() => ({ status: 200, body: { users: [] } }));
    await svc.listFollowers();
    store.data.set(TOKEN_KEY, 'yeni-anahtar');
    await svc.listFollowers();
    expect(calls.map((c) => c.auth)).toEqual([`Bearer ${TOKEN}`, 'Bearer yeni-anahtar']);
    store.data.delete(TOKEN_KEY);
    expect(await codeOf(svc.listFollowers())).toBe('not_signed_in');
  });

  it('sunucu 401: not_signed_in (Türkçe metin), oturum düştü bildirilir', async () => {
    let dropped = 0;
    const { svc } = make([{ status: 401, body: { error: 'not_signed_in' } }, { status: 401 }], { onUnauthorized: () => dropped++ });
    const err = (await svc.listNotifications().catch((e: unknown) => e)) as PeopleError;
    expect(err.code).toBe('not_signed_in');
    expect(err.message).toBe('Oturum bulunamadı. Tekrar giriş yap.');
    expect(await codeOf(svc.listNotifications())).toBe('not_signed_in');
    expect(dropped).toBe(2);
  });

  it('401 geldiğinde oturum değişmişse (çıkış yapıp yeniden girilmiş) yeni oturum kapatılmaz', async () => {
    let dropped = 0;
    let store: ReturnType<typeof make>['store'] | undefined;
    const made = make(
      () => {
        store!.data.set(TOKEN_KEY, 'yeni-anahtar');
        return { status: 401 };
      },
      { onUnauthorized: () => dropped++ },
    );
    store = made.store;
    expect(await codeOf(made.svc.listNotifications())).toBe('not_signed_in');
    expect(dropped).toBe(0);
  });

  it('internet yok: network_error', async () => {
    const { svc } = make(['offline']);
    const err = (await svc.listFollowing().catch((e: unknown) => e)) as PeopleError;
    expect(err.code).toBe('network_error');
    expect(err.message).toBe(NETWORK_ERROR_MESSAGE);
    expect(errorToMessage(err)).toBe(NETWORK_ERROR_MESSAGE);
  });

  it('süre dolarsa: timeout', async () => {
    const { svc } = make(['hang'], { timeoutMs: 10 });
    const err = (await svc.listFollowing().catch((e: unknown) => e)) as PeopleError;
    expect(err.code).toBe('timeout');
    expect(err.message).toBe(TIMEOUT_MESSAGE);
  });

  it('bilinmeyen hata kodu, 5xx ya da bozuk cevap: server_unavailable', async () => {
    const { svc } = make([{ status: 500, body: { error: 'server_error' } }, 'bad-json', { status: 400, body: { error: 'invalid_username' } }]);
    expect(await codeOf(svc.listFollowing())).toBe('server_unavailable');
    expect(await codeOf(svc.listFollowing())).toBe('server_unavailable');
    expect(await codeOf(svc.listFollowing())).toBe('server_unavailable');
    expect(errorToMessage(new PeopleError('server_unavailable'))).toBe('Sunucuya şu an ulaşılamıyor. Biraz sonra tekrar dene.');
  });

  it('her hata kodunun Türkçe metni var (genel metne düşmez)', () => {
    const codes = [
      'not_signed_in',
      'cannot_follow_self',
      'user_not_found',
      'request_not_found',
      'invalid_privacy',
      'too_many_requests',
      'network_error',
      'timeout',
      'server_unavailable',
    ] as const;
    for (const c of codes) {
      const msg = new PeopleError(c).message;
      expect(msg).not.toBe('Bir hata oluştu. Tekrar dene.');
      expect(msg).not.toBe(c);
    }
  });
});

describe('yardımcılar', () => {
  it('takip butonu: istek gönder → geri al → takibi bırak', () => {
    expect(followActionFor('none')).toBe('follow');
    expect(followActionFor('requested')).toBe('cancel');
    expect(followActionFor('following')).toBe('unfollow');
    expect(FOLLOW_BUTTON_LABELS).toEqual({ none: 'Takip et', requested: 'İstek gönderildi', following: 'Takiptesin ✓' });
  });

  it('durum değişince görme hakkı aynı gizlilik kuralıyla hesaplanır', () => {
    const followersOnly = person({ privacy: 'followers', can_see_details: false });
    expect(withFollowStatus(followersOnly, 'requested', 'me').can_see_details).toBe(false);
    expect(withFollowStatus(followersOnly, 'following', 'me').can_see_details).toBe(true);
    expect(withFollowStatus(followersOnly, 'none', 'me').can_see_details).toBe(false);
    // Gizli profili kabul edilmiş takip de açmaz.
    const hidden = person({ privacy: 'private', can_see_details: false });
    expect(withFollowStatus(hidden, 'following', 'me')).toMatchObject({ follow_status: 'following', can_see_details: false });
    expect(withFollowStatus(person(), 'none', 'me').can_see_details).toBe(true);
  });

  it('alt yazı: gizli profilde kullanıcı adı yerine 🔒 Gizli profil', () => {
    expect(personSubtitle(person())).toBe('@ayse');
    expect(personSubtitle(person({ can_see_details: false }))).toBe('🔒 Gizli profil');
    expect(personSubtitle(person({ username: null }))).toBe('');
  });

  it('parsePerson kimliksiz kaydı reddeder', () => {
    expect(parsePerson({ full_name: 'x' })).toBeNull();
    expect(parsePerson('metin')).toBeNull();
    expect(parsePerson(person())).toEqual(person());
  });

  it('zaman: ms, saniye ve tarih metni okunur', () => {
    expect(toTime(1_765_000_000_000)).toBe(1_765_000_000_000);
    expect(toTime(1_765_000_000)).toBe(1_765_000_000_000);
    expect(toTime('2026-12-12T10:00:00Z')).toBe(Date.parse('2026-12-12T10:00:00Z'));
    expect(toTime('saçma')).toBe(0);
    expect(toTime(undefined)).toBe(0);
  });

  it('bildirim zamanı Türkçe', () => {
    const now = Date.parse('2026-12-12T12:00:00Z');
    expect(timeAgo(now - 20_000, now)).toBe('az önce');
    expect(timeAgo(now - 5 * 60_000, now)).toBe('5 dk önce');
    expect(timeAgo(now - 3 * 3_600_000, now)).toBe('3 sa önce');
    expect(timeAgo(now - 2 * 86_400_000, now)).toBe('2 gün önce');
    expect(timeAgo(now - 30 * 86_400_000, now)).toMatch(/2026/);
    expect(timeAgo(0, now)).toBe('');
  });
});
