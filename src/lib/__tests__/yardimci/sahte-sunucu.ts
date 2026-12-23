import { TOKEN_KEY, type KeyValueStore } from '@/lib/session-store';

/** Testlerde ortak: sahte sunucu (fetch) ve bellekte anahtar deposu. Bu klasör test sayılmaz (package.json jest). */

export const BASE = 'https://api.test';
export const TOKEN = 'anahtar-xxxxxxxxxxxxxxxxxxxx';

export type MemoryStore = KeyValueStore & { data: Map<string, string> };

export function memoryStore(token: string | null = TOKEN): MemoryStore {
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

export type Call = { method: string; path: string; auth: string | undefined; contentType: string | undefined; body: unknown };
export type Reply = { status: number; body?: unknown; headers?: Record<string, string> } | 'offline' | 'hang' | 'govde-hang' | 'bad-json';

/** Her isteği kaydeden, sırayla verilen cevapları (ya da işlevin cevabını) dönen sahte fetch. */
export function fakeFetch(replies: Reply[] | ((call: Call) => Reply)) {
  const calls: Call[] = [];
  const fetch = (async (url: string, init?: RequestInit) => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const call: Call = {
      method: String(init?.method),
      path: url.replace(BASE, ''),
      auth: headers.Authorization,
      contentType: headers['Content-Type'],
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
    if (reply === 'govde-hang') {
      // Başlık geldi, gövde gelirken bağlantı dondu.
      const json = () => new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('Aborted'))));
      return { ok: true, status: 200, headers: { get: () => null }, json } as unknown as Response;
    }
    const h = reply === 'bad-json' ? {} : (reply.headers ?? {});
    return {
      ok: reply === 'bad-json' ? false : reply.status < 300,
      status: reply === 'bad-json' ? 502 : reply.status,
      headers: { get: (k: string) => h[k] ?? null },
      json: async () => {
        if (reply === 'bad-json') throw new SyntaxError('Unexpected token <');
        if (reply.body === undefined) throw new SyntaxError('Unexpected end of JSON input');
        return reply.body;
      },
    } as unknown as Response;
  }) as unknown as typeof globalThis.fetch;
  return { fetch, calls };
}

/** Sunucunun kişi nesnesi (api/API.md PersonSummary). */
export const person = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  username: id,
  full_name: id.toUpperCase(),
  avatar_url: null,
  can_see_details: true,
  ...over,
});

const NO_PERMS = {
  can_rsvp: false,
  can_mark_attendance: false,
  can_close: false,
  can_delete: false,
  can_comment: false,
  can_support: false,
  can_react_to_comments: false,
};

export type ServerInvitee = { id: string; rsvp?: string; excuse?: string | null; attended?: boolean | null; responded_at?: number | null };

/** Sunucunun Event nesnesi (api/API.md 7). */
export function serverEvent(over: Record<string, unknown> & { invitees?: ServerInvitee[] } = {}) {
  const { invitees = [], permissions, ...rest } = over;
  const inv = invitees.map((i) => ({ ...person(i.id), rsvp: 'pending', excuse: null, attended: null, responded_at: null, ...i }));
  return {
    id: 'ev1',
    owner: person('sahip'),
    my_role: 'owner',
    reason: 'kahve',
    title: 'Kahve',
    starts_at: Date.parse('2026-12-20T18:00:00Z'),
    location: null,
    details: '',
    notes: '',
    invite_card_id: null,
    created_at: Date.parse('2026-12-01T10:00:00Z'),
    closed_at: null,
    needs_closing: false,
    invitees: inv,
    counts: {
      going: inv.filter((i) => i.rsvp === 'going').length,
      not_going: inv.filter((i) => i.rsvp === 'notGoing').length,
      pending: inv.filter((i) => i.rsvp === 'pending').length,
    },
    reactions: { heart: { count: 0, mine: false }, like: { count: 0, mine: false }, eyes: { count: 0, mine: false } },
    comments: [],
    permissions: { ...NO_PERMS, ...(permissions as object | undefined) },
    ...rest,
  };
}
