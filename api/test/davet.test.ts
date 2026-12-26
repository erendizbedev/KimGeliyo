import { beforeEach, describe, expect, it } from 'vitest';

import { INVITE_CODE_RE, INVALID_CODES_PER_HOUR, MAX_GUESTS, newInviteCode } from '../src/davet';
import { harness, HOUR, type Json, type User } from './helpers';

const h = harness();
const { call, user, follow, createEvent, notifications } = h;
beforeEach(() => h.reset());

const DAY = 24 * HOUR;
const event = async (owner: User, invitees: User[] = [], extra: Json = {}) => {
  const r = await createEvent(owner, invitees, extra);
  expect(r.status).toBe(201);
  return r.json.event as Json;
};
const link = async (owner: User, id: string) => (await call('POST', `/events/${id}/invite-link`, owner.token)).json.event.invite_code as string;
const invitee = (e: Json, u: User) => e.invitees.find((i: Json) => i.id === u.id) as Json;

function open(code: string, cookie?: string, ip = '3.3.3.3') {
  return h.app.request(`/d/${code}`, { headers: { 'CF-Connecting-IP': ip, ...(cookie ? { Cookie: cookie } : {}) } }, { DB: h.state.env.DB });
}
function reply(code: string, form: Record<string, string>, o: { cookie?: string; origin?: string; site?: string; ip?: string } = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded', 'CF-Connecting-IP': o.ip ?? '3.3.3.3', Origin: o.origin ?? 'http://localhost' };
  if (o.cookie) headers.Cookie = o.cookie;
  if (o.site) headers['Sec-Fetch-Site'] = o.site;
  return h.app.request(`/d/${code}`, { method: 'POST', headers, body: new URLSearchParams(form).toString() }, { DB: h.state.env.DB });
}
const cookieOf = (r: Response) => r.headers.get('Set-Cookie')!.split(';')[0];

async function trio() {
  const owner = await user('fambo');
  const ali = await user('ali');
  const ayse = await user('ayse');
  await follow(owner, ali);
  await follow(owner, ayse);
  return { owner, ali, ayse };
}

describe('etkinlik düzenleme ve sonradan davet', () => {
  it('yalnız sahip, başlamadan düzenler; saat ya da yer değişince yanıtlar korunur, davetliye bildirim gider', async () => {
    const { owner, ali } = await trio();
    const e = await event(owner, [ali], { location: { name: 'Kafe', address: '' }, details: 'eski' });
    expect(e.permissions).toMatchObject({ can_edit: true, can_invite: true, can_dispute: false });
    await call('POST', `/events/${e.id}/rsvp`, ali.token, { rsvp: 'going' });
    const patch = (b: Json, u = owner) => call('PATCH', `/events/${e.id}`, u.token, b);

    let r = await patch({ title: ' Yeni ', details: 'yeni', starts_at: e.starts_at, location: { name: 'Kafe', address: '' } });
    expect(r.json.event).toMatchObject({ title: 'Yeni', details: 'yeni', location: { name: 'Kafe' } });
    expect((await notifications(ali)).notifications.map((n) => n.type)).toEqual(['event_invite']);

    r = await patch({ starts_at: e.starts_at + HOUR, location: null });
    expect(r.json.event).toMatchObject({ starts_at: e.starts_at + HOUR, location: null, details: 'yeni', counts: { going: 1 } });
    expect((await notifications(ali)).notifications[0]).toMatchObject({ type: 'event_updated', user: { id: owner.id }, event: { id: e.id, title: 'Yeni' } });

    expect((await patch({ title: '' })).json.event.title).not.toBe('');
    expect((await patch({ title: 'a'.repeat(81) })).json.error).toBe('title_too_long');
    expect((await patch({ starts_at: 'x' })).json.error).toBe('invalid_starts_at');
    expect((await patch({ starts_at: 5 })).json.error).toBe('starts_at_in_past');
    expect((await patch({ location: { name: 'a'.repeat(201) } })).json.error).toBe('location_too_long');
    expect((await patch({ title: 'x' }, ali)).json.error).toBe('not_owner');
    expect((await patch({ title: 'x' }, await user('yabanci'))).status).toBe(404);
    h.state.clock += 3 * HOUR;
    expect((await patch({ title: 'x' })).json.error).toBe('already_started');
    await call('POST', `/events/${e.id}/close`, owner.token);
    expect((await patch({ title: 'x' })).json.error).toBe('event_closed');
  });

  it('sonradan davet: takip kuralı, tekrarlar, bildirim, kapanış', async () => {
    const { owner, ali, ayse } = await trio();
    const veli = await user('veli');
    const e = await event(owner, [ali]);
    const add = (ids: unknown, u = owner) => call('POST', `/events/${e.id}/invitees`, u.token, { invitee_ids: ids });
    const r = await add([ali.id, ayse.id, ayse.id]);
    expect(r.status).toBe(200);
    expect(r.json.event.invitees.map((i: Json) => i.id)).toEqual([ali.id, ayse.id]);
    await add([ayse.id]);
    expect((await notifications(ali)).notifications).toHaveLength(1);
    expect((await notifications(ayse)).notifications.map((n) => n.type)).toEqual(['event_invite']);
    for (const bad of [[veli.id], [owner.id], ['x'], [], 'x']) expect((await add(bad)).json.error).toBe('invalid_invitees');
    expect((await add(Array.from({ length: 201 }, () => crypto.randomUUID()))).json.error).toBe('too_many_invitees');
    expect((await add([ayse.id], ali)).json.error).toBe('not_owner');
    expect((await add([ayse.id], veli)).status).toBe(404);
    h.state.clock += 2 * HOUR;
    await call('POST', `/events/${e.id}/close`, owner.token);
    expect((await add([ayse.id])).json.error).toBe('event_closed');
  });
});

describe('davet bağlantısı ve üyelerin katılması', () => {
  it('kod yalnız sahibe görünür, tekrar istekte aynıdır, iptal edilince geçersizdir', async () => {
    const { owner, ali, ayse } = await trio();
    const e = await event(owner, [ali]);
    const r = await call('POST', `/events/${e.id}/invite-link`, owner.token);
    const code = r.json.event.invite_code;
    expect(code).toMatch(INVITE_CODE_RE);
    expect(r.json.event.invite_url).toBe(`http://localhost/d/${code}`);
    expect(await link(owner, e.id)).toBe(code);
    expect((await call('GET', `/events/${e.id}`, ali.token)).json.event).toMatchObject({ invite_code: null, invite_url: null });
    expect((await call('POST', `/events/${e.id}/invite-link`, ali.token)).json.error).toBe('not_owner');
    expect((await call('DELETE', `/events/${e.id}/invite-link`, ali.token)).json.error).toBe('not_owner');
    expect((await call('POST', `/events/${e.id}/invite-link`, ayse.token)).status).toBe(404);

    expect((await call('DELETE', `/events/${e.id}/invite-link`, owner.token)).json.event).toMatchObject({ invite_code: null, invite_url: null });
    expect((await open(code)).status).toBe(404);
    expect((await reply(code, { name: 'Can', rsvp: 'going' })).status).toBe(404);
    expect((await call('POST', '/events/join', ayse.token, { code })).json.error).toBe('invalid_invite_code');
    expect(await link(owner, e.id)).not.toBe(code);
  });

  it('kod üretimi biçime uyar ve tekrar etmez', () => {
    const codes = Array.from({ length: 200 }, newInviteCode);
    expect(codes.every((x) => INVITE_CODE_RE.test(x))).toBe(true);
    expect(new Set(codes).size).toBe(200);
  });

  it('üye kodla katılır; sahip ve davetli aynen döner; kapalı, dolu, engelli, düz etkinlik kimliği', async () => {
    const { owner, ali } = await trio();
    const veli = await user('veli');
    const e = await event(owner, [ali]);
    const code = await link(owner, e.id);
    const join = (u: User, c: unknown = code) => call('POST', '/events/join', u.token, { code: c });
    let r = await join(veli);
    expect(r.status).toBe(200);
    expect(invitee(r.json.event, veli).rsvp).toBe('pending');
    await call('POST', `/events/${e.id}/rsvp`, veli.token, { rsvp: 'going' });
    r = await join(veli);
    expect(r.json.event.invitees).toHaveLength(2);
    expect(invitee(r.json.event, veli).rsvp).toBe('going');
    expect((await join(owner)).json.event.my_role).toBe('owner');
    expect((await h.raw('POST', '/events/join', undefined, { code })).status).toBe(401);

    const zeki = await user('zeki');
    expect((await join(zeki, e.id)).json.error).toBe('invalid_invite_code');
    expect((await join(zeki, null)).status).toBe(404);
    await call('POST', `/users/${owner.id}/block`, zeki.token);
    expect((await join(zeki)).json.error).toBe('invalid_invite_code');
    await call('DELETE', `/users/${owner.id}/block`, zeki.token);

    const raw = h.state.env.raw;
    for (let i = 0; i < 198; i++) {
      raw.prepare("INSERT INTO users (id, username, password_hash, created_at) VALUES (?, ?, 'x', 0)").run(`u${i}`, `dolgu${i}`);
      raw.prepare('INSERT INTO event_invitees (event_id, user_id, created_at) VALUES (?, ?, 0)').run(e.id, `u${i}`);
    }
    expect((await join(zeki)).json.error).toBe('event_full');
    expect((await join(veli)).status).toBe(200);
    h.state.clock += 2 * HOUR;
    await call('POST', `/events/${e.id}/close`, owner.token);
    expect((await join(zeki)).json.error).toBe('event_closed');
  });

  it('geçersiz kod denemesi IP başına sınırlı (sayfa ve katılma ortak)', async () => {
    const ali = await user('ali');
    for (let i = 0; i < INVALID_CODES_PER_HOUR - 1; i++) expect((await open('yok', undefined, '2.2.2.2')).status).toBe(404);
    expect((await call('POST', '/events/join', ali.token, { code: 'yok' })).status).toBe(404);
    expect((await call('POST', '/events/join', ali.token, { code: 'yok' })).status).toBe(429);
    const r = await open('yok', undefined, '2.2.2.2');
    expect(r.status).toBe(429);
    expect(r.headers.get('Retry-After')).toBe('3600');
    expect((await open('yok')).status).toBe(404);
  });
});

describe('davet sayfası (/d/:code)', () => {
  it('başlık, düzenleyen, Türkiye saati, yer, sayı ve güvenlik başlıkları; katılan adı yok', async () => {
    const { owner, ali } = await trio();
    const e = await event(owner, [ali], { starts_at: Date.UTC(2026, 11, 27, 16, 30), location: { name: 'Moda Kafe', address: 'Kadıköy' } });
    await call('POST', `/events/${e.id}/rsvp`, ali.token, { rsvp: 'going' });
    const r = await open(await link(owner, e.id));
    const html = await r.text();
    expect(r.status).toBe(200);
    for (const s of ['Kahve içelim', 'Kişi fambo', '27 Aralık 2026 Pazar', '19:30', 'Moda Kafe', 'Kadıköy', '1 kişi geliyor', 'og:title', 'https://kimgeliyo.com/#indir']) expect(html).toContain(s);
    expect(html).not.toContain('Kişi ali');
    expect(html).not.toContain('<script');
    const csp = r.headers.get('Content-Security-Policy')!;
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe');
    expect(r.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(r.headers.get('X-Robots-Tag')).toContain('noindex');
    expect(r.headers.get('X-Frame-Options')).toBe('DENY');
    expect((await open(e.id)).status).toBe(404);
  });

  it('XSS: başlık, düzenleyen, yer ve misafir adı kaçışlanır', async () => {
    const { owner } = await trio();
    const kotu = `"><script>alert('1')</script>`;
    await call('PATCH', '/auth/me', owner.token, { full_name: kotu });
    const e = await event(owner, [], { title: kotu, location: { name: kotu, address: kotu } });
    const code = await link(owner, e.id);
    const first = await reply(code, { name: kotu, rsvp: 'going' });
    for (const res of [await open(code, cookieOf(first)), await reply(code, { name: kotu, rsvp: 'x' })]) {
      const html = await res.text();
      expect(html).not.toContain('<script');
      expect(html).toContain('&quot;&gt;&lt;script&gt;');
    }
  });

  it('misafir yanıt verir, çerezle tanınır, değiştirir; sahip ve davetli görür, sahip kaldırır', async () => {
    const { owner, ali } = await trio();
    const e = await event(owner, [ali]);
    const code = await link(owner, e.id);
    const r = await reply(code, { name: '  Can \u202e Bey ', rsvp: 'going' });
    expect(r.status).toBe(303);
    expect(r.headers.get('Location')).toBe(`/d/${code}`);
    const set = r.headers.get('Set-Cookie')!;
    for (const s of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/d']) expect(set).toContain(s);
    const cookie = cookieOf(r);
    const row = h.state.env.raw.prepare('SELECT * FROM event_guests').get() as Json;
    expect(row.name).toBe('Can Bey');
    expect(JSON.stringify(row)).not.toContain(cookie.split('=')[1]);
    expect(await (await open(code, cookie)).text()).toContain('<b>Geliyorsun</b>');
    expect(await (await open(code)).text()).not.toContain('Geliyorsun');

    h.state.clock += 1000;
    await reply(code, { name: 'Can', rsvp: 'notGoing' }, { cookie });
    expect(await (await open(code, cookie)).text()).toContain('<b>Gelemiyorsun</b>');
    await reply(code, { name: 'Ece', rsvp: 'going' });
    for (const u of [owner, ali]) {
      const ev = (await call('GET', `/events/${e.id}`, u.token)).json.event;
      expect(ev.guests).toEqual([
        { id: row.id, name: 'Can', rsvp: 'notGoing', responded_at: h.state.clock },
        { id: expect.any(String), name: 'Ece', rsvp: 'going', responded_at: h.state.clock },
      ]);
      expect(ev.guest_counts).toEqual({ going: 1, not_going: 1 });
      expect(ev.counts).toEqual({ going: 0, not_going: 0, pending: 1 });
    }
    expect((await call('DELETE', `/events/${e.id}/guests/${row.id}`, ali.token)).json.error).toBe('not_owner');
    expect((await call('DELETE', `/events/${e.id}/guests/${row.id}`, (await user('x1x')).token)).status).toBe(404);
    const other = await event(owner);
    expect((await call('DELETE', `/events/${other.id}/guests/${row.id}`, owner.token)).json.error).toBe('guest_not_found');
    expect((await call('DELETE', `/events/${e.id}/guests/${row.id}`, owner.token)).json.event.guests).toHaveLength(1);
    expect((await call('DELETE', `/events/${e.id}/guests/${row.id}`, owner.token)).json.error).toBe('guest_not_found');
  });

  it('köken, ad, kapanış, IP sınırı ve 200 misafir denetimi', async () => {
    const { owner } = await trio();
    const e = await event(owner);
    const code = await link(owner, e.id);
    const ok = { name: 'Can', rsvp: 'going' };
    expect((await reply(code, ok, { origin: 'https://kotu.example' })).status).toBe(403);
    expect((await reply(code, ok, { origin: 'null', site: 'cross-site' })).status).toBe(403);
    expect((await reply(code, { name: ' ', rsvp: 'going' })).status).toBe(400);
    expect((await reply(code, { name: 'a'.repeat(61), rsvp: 'going' })).status).toBe(400);
    expect((await reply(code, { name: 'Can', rsvp: 'pending' })).status).toBe(400);
    expect((await reply(code, { ...ok, dolgu: 'x'.repeat(20_000) })).status).toBe(400);
    // Tarayıcı no-referrer sayfadan "Origin: null" gönderir.
    const mine = await reply(code, ok, { origin: 'null', site: 'same-origin' });
    expect(mine.status).toBe(303);

    const ins = h.state.env.raw.prepare("INSERT INTO event_guests (id, event_id, token_hash, name, rsvp, responded_at, created_at) VALUES (?, ?, ?, 'x', 'going', 0, 0)");
    for (let i = 1; i < MAX_GUESTS; i++) ins.run(`g${i}`, e.id, `h${i}`);
    expect((await reply(code, ok)).status).toBe(409);
    expect((await reply(code, { ...ok, rsvp: 'notGoing' }, { cookie: cookieOf(mine) })).status).toBe(303);
    let last = 0;
    for (let i = 0; i < 60; i++) last = (await reply(code, ok, { cookie: cookieOf(mine), ip: '4.4.4.4' })).status;
    expect(last).toBe(303);
    expect((await reply(code, ok, { cookie: cookieOf(mine), ip: '4.4.4.4' })).status).toBe(429);

    h.state.clock += 2 * HOUR;
    await call('POST', `/events/${e.id}/close`, owner.token);
    expect(await (await open(code)).text()).toContain('Etkinlik sona erdi');
    expect((await reply(code, ok, { cookie: cookieOf(mine) })).status).toBe(409);
  });

  it('assetlinks.json', async () => {
    const r = await h.app.request('/.well-known/assetlinks.json');
    expect(r.headers.get('Content-Type')).toContain('application/json');
    expect(((await r.json()) as Json)[0].target.package_name).toBe('com.kimgeliyo.app');
  });
});

describe('yoklama itirazı', () => {
  async function closed(attended = false) {
    const { owner, ali, ayse } = await trio();
    const e = await event(owner, [ali, ayse]);
    await call('POST', `/events/${e.id}/rsvp`, ali.token, { rsvp: 'going' });
    await call('POST', `/events/${e.id}/rsvp`, ayse.token, { rsvp: 'going' });
    h.state.clock += 2 * HOUR;
    await call('POST', `/events/${e.id}/attendance`, owner.token, { user_id: ali.id, attended });
    expect((await call('POST', `/events/${e.id}/dispute`, ali.token)).json.error).toBe('event_not_closed');
    await call('POST', `/events/${e.id}/close`, owner.token);
    return { owner, ali, ayse, id: e.id as string };
  }

  it('itiraz, bildirim, görünürlük ve kabul: geldi sayılır, puan düzelir', async () => {
    const { owner, ali, ayse, id } = await closed();
    const score = async () => (await call('GET', '/me/stats', ali.token)).json.stats.broke;
    expect(await score()).toBe(1);
    expect((await call('GET', `/events/${id}`, ali.token)).json.event.permissions.can_dispute).toBe(true);
    expect((await call('POST', `/events/${id}/dispute/${ali.id}`, owner.token, { accept: true })).json.error).toBe('no_dispute');
    expect((await call('POST', `/events/${id}/dispute`, ayse.token)).json.error).toBe('not_disputable');
    expect((await call('POST', `/events/${id}/dispute`, owner.token)).json.error).toBe('not_invited');
    const r = await call('POST', `/events/${id}/dispute`, ali.token);
    expect(invitee(r.json.event, ali).dispute).toBe('open');
    expect(r.json.event.permissions.can_dispute).toBe(false);
    expect((await call('POST', `/events/${id}/dispute`, ali.token)).json.error).toBe('already_disputed');
    expect(invitee((await call('GET', `/events/${id}`, ayse.token)).json.event, ali).dispute).toBeNull();
    expect((await notifications(owner)).notifications[0]).toMatchObject({ type: 'event_dispute', user: { id: ali.id }, event: { id } });

    expect((await call('POST', `/events/${id}/dispute/${ali.id}`, ayse.token, { accept: true })).json.error).toBe('not_owner');
    expect((await call('POST', `/events/${id}/dispute/${ali.id}`, owner.token, {})).status).toBe(400);
    const done = await call('POST', `/events/${id}/dispute/${ali.id}`, owner.token, { accept: true });
    expect(invitee(done.json.event, ali)).toMatchObject({ dispute: 'accepted', attended: true });
    expect((await call('POST', `/events/${id}/dispute/${ali.id}`, owner.token, { accept: false })).json.error).toBe('no_dispute');
    expect((await notifications(ali)).notifications[0]).toMatchObject({ type: 'event_dispute_result', accepted: true, user: { id: owner.id }, event: { id } });
    expect(await score()).toBe(0);
  });

  it('ret; 7 günden sonra itiraz yok', async () => {
    const a = await closed();
    await call('POST', `/events/${a.id}/dispute`, a.ali.token);
    const r = await call('POST', `/events/${a.id}/dispute/${a.ali.id}`, a.owner.token, { accept: false });
    expect(invitee(r.json.event, a.ali)).toMatchObject({ dispute: 'rejected', attended: false });
    expect((await notifications(a.ali)).notifications[0]).toMatchObject({ type: 'event_dispute_result', accepted: false });
    h.reset();
    const b = await closed();
    h.state.clock += 7 * DAY + 1;
    expect((await call('GET', `/events/${b.id}`, b.ali.token)).json.event.permissions.can_dispute).toBe(false);
    expect((await call('POST', `/events/${b.id}/dispute`, b.ali.token)).json.error).toBe('not_disputable');
  });
});
