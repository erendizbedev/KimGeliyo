import { Hono } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';

import { clientIp, type Ctx, type Env } from './auth';
import { newToken, tokenId } from './password';
import { DOWNLOAD_URL, esc, formOf, message, page, sameOrigin, waitText } from './sayfa';
import { hitWindow, windowLeft } from './throttle';

/**
 * Davet bağlantısı sayfası (/d/:code): uygulaması olmayan kişi "Geliyorum" / "Gelemem" der. JS gerekmez.
 * Diğer katılanların adı gösterilmez, yalnızca kaç kişinin geldiği. Kod dışında etkinliğe erişim yoktur.
 */

export const MAX_GUESTS = 200;
export const MAX_GUEST_NAME = 60;
/** IP başına saatlik yanıt ve geçersiz kod denemesi (düğün gibi ortak ağlar için geniş). */
export const GUEST_REPLIES_PER_HOUR = 60;
export const INVALID_CODES_PER_HOUR = 60;
const HOUR = 60 * 60_000;
const COOKIE = 'kg_misafir';
const COOKIE_RE = /^[A-Za-z0-9_-]{43}$/;

// Karışan harfler (0/O, 1/l/I) yok; bağlantının sonunda işaret kalmasın diye yalnızca harf ve rakam. 22 × log2(57) ≈ 128 bit.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const CODE_LENGTH = 22;
export const INVITE_CODE_RE = /^[2-9A-HJ-NP-Za-km-z]{22}$/;

export function newInviteCode(): string {
  let s = '';
  while (s.length < CODE_LENGTH) {
    for (const b of crypto.getRandomValues(new Uint8Array(32))) {
      // Eşit dağılım için artan baytlar atılır.
      if (b < 256 - (256 % ALPHABET.length) && s.length < CODE_LENGTH) s += ALPHABET[b % ALPHABET.length];
    }
  }
  return s;
}

export const inviteUrl = (origin: string, code: string) => `${origin}/d/${code}`;

type Invite = {
  id: string;
  title: string;
  starts_at: number;
  location_name: string | null;
  location_address: string | null;
  closed_at: number | null;
  owner: string;
  going: number;
};
type Guest = { name: string; rsvp: 'going' | 'notGoing' };

const DATE = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
const TIME = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hour12: false });

/** Koda göre etkinlik; geçersizse IP'nin sayacı artar. Yanıt hazırsa (hata sayfası) Response döner. */
async function findInvite(c: Ctx, t: number): Promise<Invite | Response> {
  const db = c.env.DB;
  const key = `davet-kod:ip:${clientIp(c)}`;
  const wait = await windowLeft(db, key, t, INVALID_CODES_PER_HOUR);
  if (wait > 0) return message(c, 429, 'Çok fazla deneme', waitText(wait), wait);
  const code = c.req.param('code') ?? '';
  const row = INVITE_CODE_RE.test(code)
    ? await db
        .prepare(
          `SELECT e.id, e.title, e.starts_at, e.location_name, e.location_address, e.closed_at,
             COALESCE(NULLIF(TRIM(u.display_name), ''), u.username) AS owner,
             (SELECT COUNT(*) FROM event_invitees WHERE event_id = e.id AND rsvp = 'going')
               + (SELECT COUNT(*) FROM event_guests WHERE event_id = e.id AND rsvp = 'going') AS going
           FROM events e JOIN users u ON u.id = e.owner_id WHERE e.invite_code = ?`,
        )
        .bind(code)
        .first<Invite>()
    : null;
  if (row) return row;
  await hitWindow(db, key, t, INVALID_CODES_PER_HOUR, HOUR);
  return message(c, 404, 'Bu davet artık geçerli değil', 'Bağlantı iptal edilmiş, etkinlik silinmiş ya da adres eksik kopyalanmış olabilir. Seni davet eden kişiden yeni bağlantı iste.');
}

/** Çerezin veritabanındaki karşılığı etkinliğe özeldir: iki etkinlikteki aynı kişi eşleştirilemez. */
const guestHash = (eventId: string, token: string) => tokenId(`${eventId}:${token}`);

function guestToken(c: Ctx): string | null {
  const v = getCookie(c, COOKIE);
  return v && COOKIE_RE.test(v) ? v : null;
}

async function currentGuest(c: Ctx, eventId: string): Promise<Guest | null> {
  const token = guestToken(c);
  if (!token) return null;
  return c.env.DB
    .prepare('SELECT name, rsvp FROM event_guests WHERE event_id = ? AND token_hash = ?')
    .bind(eventId, await guestHash(eventId, token))
    .first<Guest>();
}

function invitePage(c: Ctx, ev: Invite, guest: Guest | null, error?: { status: 400 | 409 | 429; text: string; name: string; wait?: number }) {
  const start = new Date(ev.starts_at);
  const day = DATE.format(start);
  const time = TIME.format(start);
  const place = [ev.location_name, ev.location_address].filter((v): v is string => !!v);
  const url = inviteUrl(new URL(c.req.url).origin, c.req.param('code') ?? '');
  const description = `${ev.owner} seni davet ediyor. ${day}, ${time}${place.length ? ` · ${place[0]}` : ''}`;
  const og = [
    ['og:type', 'website'],
    ['og:site_name', 'KimGeliyo?'],
    ['og:locale', 'tr_TR'],
    ['og:title', ev.title],
    ['og:description', description],
    ['og:url', url],
  ]
    .map(([p, v]) => `<meta property="${p}" content="${esc(v)}">`)
    .join('');
  const closed = ev.closed_at !== null;
  const card = `<div class="card"><p class="by"><strong>${esc(ev.owner)}</strong> seni davet ediyor</p><h1>${esc(ev.title)}</h1>
<dl><div><dt>Ne zaman</dt><dd>${esc(day)}, ${esc(time)}</dd></div>${
    place.length ? `<div><dt>Nerede</dt><dd>${place.map(esc).join('<br>')}</dd></div>` : ''
  }</dl>${ev.going > 0 ? `<p class="count">${ev.going} kişi geliyor</p>` : ''}</div>`;
  const going = guest?.rsvp === 'going';
  const state = guest
    ? `<div class="state" role="status"><b>${going ? 'Geliyorsun' : 'Gelemiyorsun'}</b><span class="muted">${
        closed ? 'Yanıtın bu şekilde kaldı.' : `Yanıtın ${esc(ev.owner)} adlı kişiye iletildi. Fikrin değişirse aşağıdan güncelle.`
      }</span></div>`
    : '';
  const button = (value: 'going' | 'notGoing', label: string, second: boolean) =>
    `<button${second ? ' class="ikincil"' : ''} name="rsvp" value="${value}">${label}</button>`;
  // Yanıtlayan da iki düğmeyi görür: kararını değiştirebilir ya da yalnızca adını düzeltebilir.
  const form = closed
    ? '<div class="state gap"><b>Etkinlik sona erdi</b><span class="muted">Artık yanıt alınmıyor.</span></div>'
    : `<form method="post" action="${esc(new URL(url).pathname)}"><label for="name">Adın</label>
<input id="name" type="text" name="name" required maxlength="${MAX_GUEST_NAME}" autocomplete="name" value="${esc(error?.name ?? guest?.name ?? '')}">
${guest ? button('going', going ? 'Geliyorum (seçili)' : 'Geliyorum', !going) + button('notGoing', going ? 'Gelemem' : 'Gelemem (seçili)', going) : button('going', 'Geliyorum', false) + button('notGoing', 'Gelemem', true)}</form>`;
  const body = `${card}${error ? `<div class="error" role="alert">${esc(error.text)}</div>` : ''}${state}${form}
<footer>Kendi etkinliğini kurmak ister misin?<br><a href="${DOWNLOAD_URL}">KimGeliyo? uygulamasını indir</a></footer>`;
  return page(c, error?.status ?? 200, { title: `${ev.title} · KimGeliyo?`, body, head: og + `<meta name="description" content="${esc(description)}">` }, error?.wait);
}

/** Ad: görünmez denetim ve yön değiştirme karakterleri atılır, boşluklar toplanır. */
const cleanName = (v: string) =>
  v
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function davetRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();

  r.get('/:code', async (c) => {
    const ev = await findInvite(c, now());
    if (ev instanceof Response) return ev;
    return invitePage(c, ev, await currentGuest(c, ev.id));
  });

  r.post('/:code', async (c) => {
    const t = now();
    if (!sameOrigin(c)) return message(c, 403, 'Yanıt alınamadı', 'Davet bağlantısını yeniden açıp oradan yanıt ver.');
    const form = await formOf(c);
    if (!form) return message(c, 400, 'Yanıt alınamadı', 'Davet bağlantısını yeniden açıp oradan yanıt ver.');
    const ev = await findInvite(c, t);
    if (ev instanceof Response) return ev;
    const guest = await currentGuest(c, ev.id);
    const name = cleanName(form.name ?? '');
    const error = (status: 400 | 409 | 429, text: string, wait?: number) => invitePage(c, ev, guest, { status, text, name: name.slice(0, MAX_GUEST_NAME), wait });
    if (ev.closed_at !== null) return error(409, 'Etkinlik sona erdi, yanıtın kaydedilmedi.');
    if (!name || name.length > MAX_GUEST_NAME) return error(400, 'Adını yaz (en çok 60 karakter).');
    const rsvp = form.rsvp;
    if (rsvp !== 'going' && rsvp !== 'notGoing') return error(400, 'Geliyorum ya da Gelemem seç.');
    const db = c.env.DB;
    const wait = await hitWindow(db, `davet-yanit:ip:${clientIp(c)}`, t, GUEST_REPLIES_PER_HOUR, HOUR);
    if (wait > 0) return error(429, `Bu ağdan çok fazla yanıt geldi. ${waitText(wait)}`, wait);

    const token = guestToken(c) ?? newToken();
    const hash = await guestHash(ev.id, token);
    // Kapanış, iptal ve 200 misafir sınırı yazarken yeniden denetlenir.
    const res = await db
      .prepare(
        `INSERT INTO event_guests (id, event_id, token_hash, name, rsvp, responded_at, created_at)
         SELECT ?1, e.id, ?3, ?4, ?5, ?6, ?6 FROM events e
         WHERE e.id = ?2 AND e.closed_at IS NULL AND e.invite_code = ?8
           AND (EXISTS (SELECT 1 FROM event_guests WHERE event_id = ?2 AND token_hash = ?3)
             OR (SELECT COUNT(*) FROM event_guests WHERE event_id = ?2) < ?7)
         ON CONFLICT(event_id, token_hash) DO UPDATE SET name = ?4, rsvp = ?5, responded_at = ?6`,
      )
      .bind(crypto.randomUUID(), ev.id, hash, name, rsvp, t, MAX_GUESTS, c.req.param('code'))
      .run();
    if (res.meta.changes === 0) return error(409, 'Yanıtın kaydedilemedi: bu davet doldu ya da kapandı.');
    setCookie(c, COOKIE, token, { path: '/d', httpOnly: true, secure: true, sameSite: 'Lax', maxAge: 180 * 24 * 60 * 60 });
    c.header('Referrer-Policy', 'no-referrer');
    c.header('Cache-Control', 'private, no-store');
    // Yenilemede form yeniden gönderilmesin.
    return c.redirect(new URL(c.req.url).pathname, 303);
  });

  return r;
}
