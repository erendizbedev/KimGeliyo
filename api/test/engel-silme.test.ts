import { generateKeyPairSync } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { harness, HOUR, type Json, type User } from './helpers';

const h = harness();
const { call, user, follow, createEvent, notifications } = h;
beforeEach(() => h.reset());
afterEach(() => vi.unstubAllGlobals());

const PW = 'gizli-sifre1';
const block = (a: User, b: User) => call('POST', `/users/${b.id}/block`, a.token);
const search = async (a: User, q: string) => (await call('GET', `/users/search?q=${q}`, a.token)).json.users.map((u: Json) => u.username);

describe('engelleme', () => {
  it('takip ve istekler iki yönde silinir; arama, profil, takip ve davet kapanır; kaldırınca açılır', async () => {
    const ali = await user('ali');
    const veli = await user('veli');
    await follow(ali, veli);
    await follow(veli, ali);
    expect((await block(ali, veli)).json).toEqual({ blocked: true });
    expect((await block(ali, veli)).status).toBe(200);
    for (const u of [ali, veli]) {
      expect((await call('GET', '/me/following', u.token)).json.users).toEqual([]);
      expect((await call('GET', '/me/followers', u.token)).json.users).toEqual([]);
    }
    expect(await search(ali, 'veli')).toEqual([]);
    expect(await search(veli, 'ali')).toEqual([]);
    expect((await call('GET', `/users/${ali.id}`, veli.token)).json.error).toBe('user_not_found');
    expect((await call('GET', `/users/${ali.id}/stats`, veli.token)).status).toBe(404);
    expect((await call('GET', `/users/${veli.id}`, ali.token)).json.user).toMatchObject({ blocked: true, bio: null, followers_count: null, follow_status: 'none' });
    expect((await call('POST', `/users/${ali.id}/follow`, veli.token)).status).toBe(404);
    expect((await call('POST', `/users/${veli.id}/follow`, ali.token)).status).toBe(404);
    expect((await createEvent(ali, [veli])).json.error).toBe('invalid_invitees');
    expect((await createEvent(veli, [ali])).json.error).toBe('invalid_invitees');
    expect((await call('GET', '/me/blocks', ali.token)).json.users.map((u: Json) => u.id)).toEqual([veli.id]);
    expect((await call('GET', '/me/blocks', veli.token)).json.users).toEqual([]);

    expect((await call('DELETE', `/users/${veli.id}/block`, ali.token)).json).toEqual({ blocked: false });
    expect((await call('GET', `/users/${veli.id}`, ali.token)).json.user.blocked).toBe(false);
    expect(await search(veli, 'ali')).toEqual(['ali']);
    expect((await block(ali, ali)).json.error).toBe('cannot_block_self');
    expect((await call('POST', `/users/${crypto.randomUUID()}/block`, ali.token)).json.error).toBe('user_not_found');
    expect((await call('GET', '/me/blocks')).status).toBe(401);
  });

  it('bekleyen istek ve bildirimi kalkar', async () => {
    const ali = await user('ali', 'private');
    const veli = await user('veli');
    await call('POST', `/users/${ali.id}/follow`, veli.token);
    await block(ali, veli);
    expect((await notifications(ali)).notifications).toEqual([]);
    expect((await call('POST', `/me/follow-requests/${veli.id}/accept`, ali.token)).status).toBe(404);
  });

  it('ortak etkinlik durur; engellenenin yorumu engelleyene görünmez, aralarında bildirim gitmez', async () => {
    const owner = await user('fambo');
    const ali = await user('ali');
    const veli = await user('veli');
    await follow(owner, ali);
    await follow(owner, veli);
    const id = (await createEvent(owner, [ali, veli])).json.event.id;
    for (const u of [ali, veli]) await call('POST', `/events/${id}/rsvp`, u.token, { rsvp: 'going' });
    h.state.clock += 2 * HOUR;
    await call('POST', `/events/${id}/close`, owner.token);
    await block(ali, veli);
    const before = (await notifications(ali)).notifications.length;
    const cid = (await call('POST', `/events/${id}/comments`, veli.token, { text: 'selam' })).json.event.comments[0].id;
    expect((await call('GET', `/events/${id}`, ali.token)).json.event.comments).toEqual([]);
    expect((await call('GET', `/events/${id}`, owner.token)).json.event.comments).toHaveLength(1);
    expect((await notifications(ali)).notifications).toHaveLength(before);
    expect((await notifications(owner)).notifications[0].type).toBe('event_comment');
    expect((await call('POST', '/reports', ali.token, { target_type: 'comment', target_id: cid, reason: 'taciz' })).status).toBe(404);
  });
});

describe('şikâyet', () => {
  it('kişi, etkinlik, yorum; görünmeyen hedef 404; tekrar tek kayıt; günde 20', async () => {
    const owner = await user('fambo');
    const ali = await user('ali');
    const veli = await user('veli');
    await follow(owner, ali);
    const id = (await createEvent(owner, [ali])).json.event.id;
    h.state.clock += 2 * HOUR;
    await call('POST', `/events/${id}/close`, owner.token);
    const cid = (await call('POST', `/events/${id}/comments`, owner.token, { text: 'x' })).json.event.comments[0].id;
    const report = (u: User, target_type: string, target_id: string, o: Json = {}) => call('POST', '/reports', u.token, { target_type, target_id, reason: 'spam', ...o });
    for (const [type, tid] of [['user', owner.id], ['event', id], ['comment', cid]]) {
      const r = await report(ali, type, tid, { note: ' not ' });
      expect([r.status, r.json]).toEqual([201, { ok: true }]);
    }
    expect((await report(ali, 'event', id)).status).toBe(200);
    const rows = h.state.env.raw.prepare('SELECT * FROM reports').all() as Json[];
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.target_user_id === owner.id && r.note === 'not')).toBe(true);
    expect((await report(veli, 'event', id)).json.error).toBe('target_not_found');
    expect((await report(veli, 'comment', cid)).json.error).toBe('target_not_found');
    expect((await report(veli, 'user', crypto.randomUUID())).json.error).toBe('target_not_found');
    await block(owner, veli);
    expect((await report(veli, 'user', owner.id)).status).toBe(404);
    for (const bad of [{ reason: 'x' }, { note: 'a'.repeat(501) }, { note: 5 }, { target_type: 'x' }, { target_id: null }]) {
      expect((await report(ali, 'user', veli.id, bad)).json.error).toBe('invalid_report');
    }
    expect((await call('POST', '/reports', undefined, {})).status).toBe(401);
    h.state.env.raw.prepare('UPDATE login_attempts SET attempts = 20 WHERE key = ?').run(`sikayet:u:${ali.id}`);
    expect((await report(ali, 'user', veli.id)).status).toBe(429);
    expect((await report(ali, 'user', owner.id)).status).toBe(200);
  });
});

/** Bütün tablolarda metin arar (silinen kişiden iz kalmasın). */
function izler(...needles: string[]): string[] {
  const raw = h.state.env.raw;
  const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[];
  return tables.flatMap(({ name }) =>
    (raw.prepare(`SELECT * FROM ${name}`).all() as Json[]).filter((r) => needles.some((n) => JSON.stringify(r).includes(n))).map((r) => `${name}: ${JSON.stringify(r)}`),
  );
}

async function doluHesap() {
  const ali = await user('silinecek');
  const veli = await user('veli');
  const can = await user('can');
  await follow(ali, veli);
  await follow(veli, ali);
  const raw = h.state.env.raw;
  const acik = (await createEvent(ali, [veli], { title: 'Açık olan' })).json.event.id;
  const eski = (await createEvent(ali, [veli], { title: 'Kapanan' })).json.event.id;
  const velininki = (await createEvent(veli, [ali])).json.event.id;
  await call('POST', `/events/${velininki}/rsvp`, ali.token, { rsvp: 'going' });
  await call('POST', `/events/${acik}/invite-link`, ali.token);
  raw.prepare("INSERT INTO event_guests VALUES ('g', ?, 'h', 'Misafir', 'going', 0, 0)").run(acik);
  h.state.clock += 2 * HOUR;
  await call('POST', `/events/${eski}/close`, ali.token);
  await call('POST', `/events/${velininki}/close`, veli.token);
  await call('POST', `/events/${velininki}/comments`, ali.token, { text: 'yorumum' });
  await call('POST', `/events/${velininki}/reactions`, ali.token, { kind: 'heart' });
  await block(ali, can);
  await block(can, ali);
  await call('POST', '/reports', ali.token, { target_type: 'user', target_id: veli.id, reason: 'spam' });
  await call('POST', '/reports', veli.token, { target_type: 'user', target_id: ali.id, reason: 'spam' });
  await call('PUT', '/me/push-token', ali.token, { token: 'tel-ali' });
  await call('PUT', '/me/avatar', ali.token, { data: Buffer.from([0xff, 0xd8, 0xff, 0]).toString('base64') });
  await call('PATCH', '/me/settings', ali.token, { app_sounds: false });
  expect((await h.raw('POST', '/hata', ali.token, { kind: 'error', message: 'patladı' })).status).toBeLessThan(300);
  expect((await call('POST', '/geri-bildirim', ali.token, { konu: 'fikir', mesaj: 'uzunca bir mesaj' })).status).toBe(201);
  raw.prepare("INSERT INTO premium_kodlari (code_hash, days, created_at, used_by, used_at) VALUES ('ozet', 30, 0, ?, 5)").run(ali.id);
  raw.prepare("INSERT INTO entitlements VALUES (?, 'kod', NULL, 0)").run(ali.id);
  // Tekrarlayan etkinlik (biri silinmiş: seride saklanan kopya), başkasının serisindeki davet ve profil süsü.
  await createEvent(ali, [], { repeat: 'weekly' });
  await call('DELETE', `/events/${(await createEvent(ali, [veli], { repeat: 'monthly' })).json.event.id}`, ali.token);
  raw.prepare("DELETE FROM notifications WHERE type = 'event_cancelled'").run();
  raw.prepare("INSERT INTO entitlements VALUES (?, 'premium', NULL, 0)").run(veli.id);
  await call('DELETE', `/events/${(await createEvent(veli, [ali], { repeat: 'weekly' })).json.event.id}`, veli.token);
  expect((await call('PATCH', '/auth/me', ali.token, { profile_style: { emblem: 'tac' } })).status).toBe(200);
  expect(raw.prepare('SELECT COUNT(*) AS n FROM event_series_invitees').get()).toEqual({ n: 2 });
  await call('POST', '/auth/signin', undefined, { username: 'silinecek', password: 'yanlis-sifre' });
  return { ali, veli, can, velininki };
}

describe('hesap silme (uygulama)', () => {
  it('iz bırakmaz; davetliye iptal bildirimi gider; kullanılmış kod kullanılmış kalır', async () => {
    const { ali, veli, velininki } = await doluHesap();
    expect(izler(ali.id).length).toBeGreaterThan(20);
    const r = await call('DELETE', '/auth/me', ali.token, { password: PW });
    expect([r.status, r.json]).toEqual([200, { ok: true }]);
    expect(izler(ali.id, 'silinecek', 'yorumum', 'tel-ali', 'uzunca bir mesaj', 'patladı', 'Misafir')).toEqual([]);
    expect(h.state.env.raw.prepare('SELECT owner_id FROM event_series').all()).toEqual([{ owner_id: veli.id }]);
    expect(h.state.env.raw.prepare('SELECT * FROM event_series_invitees').all()).toEqual([]);
    expect(h.state.env.raw.prepare('SELECT used_by, used_at FROM premium_kodlari').get()).toMatchObject({ used_by: null, used_at: 5 });
    expect((await call('GET', '/auth/me', ali.token)).status).toBe(401);
    const n = (await notifications(veli)).notifications;
    expect(n.filter((x) => x.type === 'event_cancelled')).toMatchObject([{ user: null, event: { id: null, title: 'Açık olan' } }]);
    expect((await call('GET', `/events/${velininki}`, veli.token)).json.event).toMatchObject({ invitees: [], comments: [] });
    expect((await call('POST', '/auth/signin', undefined, { username: 'silinecek', password: PW })).status).toBe(401);
    expect((await user('silinecek')).id).not.toBe(ali.id);
  });

  it('yanlış şifre 403, 5 hatadan sonra 429; kilit girişle ortak; oturumsuz 401', async () => {
    const ali = await user('ali');
    expect((await call('DELETE', '/auth/me', undefined, { password: PW })).status).toBe(401);
    expect((await call('DELETE', '/auth/me', ali.token)).json.error).toBe('wrong_password');
    for (let i = 0; i < 4; i++) expect((await call('DELETE', '/auth/me', ali.token, { password: 'yanlis' })).status).toBe(403);
    const r = await call('DELETE', '/auth/me', ali.token, { password: PW });
    expect([r.status, r.json.error]).toEqual([429, 'too_many_attempts']);
    expect((await call('POST', '/auth/signin', undefined, { username: 'ali', password: PW })).status).toBe(429);
    expect((await call('GET', '/auth/me', ali.token)).status).toBe(200);
  });
});

describe('hesap silme (web)', () => {
  const send = (form: Record<string, string>, origin = 'http://localhost') =>
    h.app.request(
      '/hesap-sil',
      { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'CF-Connecting-IP': '5.5.5.5', Origin: origin }, body: new URLSearchParams(form).toString() },
      { DB: h.state.env.DB },
    );

  it('onay ve şifre ister, hesabın varlığını ele vermez, siler', async () => {
    const { ali } = await doluHesap();
    expect((await h.app.request('/hesap-sil', {}, { DB: h.state.env.DB })).status).toBe(200);
    const f = { username: '@Silinecek', password: PW, onay: '1' };
    expect((await send(f, 'https://kotu.example')).status).toBe(403);
    expect((await send({ username: 'silinecek', password: PW })).status).toBe(400);
    const wrong = async (username: string) => {
      const r = await send({ username, password: 'yanlis', onay: '1' });
      return [r.status, (await r.text()).replaceAll(username, '')];
    };
    h.state.env.raw.exec('DELETE FROM login_attempts');
    // Var olan ve olmayan ad: kilide kadar aynı yanıt.
    for (let i = 0; i < 5; i++) expect(await wrong('silinecek')).toEqual(await wrong('hicyokboyle'));
    expect(await wrong('silinecek')).toEqual(await wrong('hicyokboyle'));
    expect((await send(f)).status).toBe(429);
    h.state.clock += HOUR;
    const xss = await (await send({ ...f, username: '"><script>x' })).text();
    expect(xss).not.toContain('<script');
    const ok = await send(f);
    expect(ok.status).toBe(200);
    expect(await ok.text()).toContain('Hesabın silindi');
    expect(izler(ali.id)).toEqual([]);
  });
});

describe('etkinlik push bildirimleri', () => {
  it('davet, yanıt, güncelleme, iptal ve hesap silme; engelli kişiye gitmez', async () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
    const FCM_SERVICE_ACCOUNT = JSON.stringify({ project_id: 'p', client_email: 'c@d', private_key: privateKey });
    const owner = await user('fambo');
    const ali = await user('ali');
    const veli = await user('veli');
    for (const u of [ali, veli]) await follow(owner, u);
    for (const u of [owner, ali, veli]) await call('PUT', '/me/push-token', u.token, { token: `tel-${u.username}` });
    const sent: Json[] = [];
    vi.stubGlobal('fetch', async (url: string, init: { body: unknown }) => {
      if (url.includes('oauth2')) return new Response(JSON.stringify({ access_token: 't' }));
      sent.push(JSON.parse(String(init.body)).message);
      return new Response('{}');
    });
    const go = async (u: User, method: string, path: string, body: Json, n: number) => {
      sent.length = 0;
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` };
      const r = await h.app.request(path, { method, headers, body: JSON.stringify(body) }, { DB: h.state.env.DB, FCM_SERVICE_ACCOUNT });
      expect(r.status).toBeLessThan(300);
      await vi.waitFor(() => expect(sent).toHaveLength(n));
      await new Promise((ok) => setTimeout(ok, 20));
      expect(sent).toHaveLength(n);
      return (await r.json()) as Json;
    };
    const yeni = { reason: 'kahve', title: 'Kahve', starts_at: h.state.clock + HOUR, invitee_ids: [ali.id, veli.id] };
    const id = (await go(owner, 'POST', '/events', yeni, 2)).event.id;
    expect(sent[0]).toMatchObject({ notification: { title: 'Kahve', body: 'Kişi fambo seni davet etti' }, data: { type: 'event_invite', eventId: id } });
    await go(ali, 'POST', `/events/${id}/rsvp`, { rsvp: 'going' }, 1);
    expect(sent[0]).toMatchObject({ token: 'tel-fambo', notification: { body: 'Kişi ali geliyor' }, data: { type: 'event_rsvp', eventId: id } });
    await block(veli, owner);
    await go(owner, 'PATCH', `/events/${id}`, { starts_at: h.state.clock + 2 * HOUR }, 1);
    expect(sent[0]).toMatchObject({ token: 'tel-ali', data: { type: 'event_updated', eventId: id } });
    await go(owner, 'DELETE', `/events/${id}`, {}, 1);
    expect(sent[0]).toMatchObject({ token: 'tel-ali', notification: { title: 'Kahve', body: 'Etkinlik iptal edildi' }, data: { type: 'event_cancelled', eventId: id } });
    await go(owner, 'POST', '/events', { ...yeni, invitee_ids: [ali.id] }, 1);
    await go(owner, 'DELETE', '/auth/me', { password: PW }, 1);
    expect(sent[0]).toMatchObject({ token: 'tel-ali', notification: { title: 'Kahve' }, data: { type: 'event_cancelled' } });
  });
});
