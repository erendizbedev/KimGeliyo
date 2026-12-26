import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../src/index';
import { FOLLOW_REQUESTS_PER_HOUR, FOLLOW_REQUESTS_PER_TARGET_PER_DAY, SEARCHES_PER_HOUR } from '../src/people';
import { zodiacOf } from '../src/people';
import { createTestDb } from './d1';

let clock = Date.UTC(2026, 11, 11, 12);
let env: ReturnType<typeof createTestDb>;
const app = createApp(() => clock);

type Json = Record<string, any>;
type User = { id: string; token: string; username: string };

let ipSeq = 0;

async function call(method: string, path: string, token?: string, body?: unknown) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '2.2.2.2' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await app.request(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }, { DB: env.DB });
  return { status: res.status, headers: res.headers, json: (await res.json()) as Json };
}

/** Her hesap ayrı IP'den açılır (IP başına saatlik kayıt sınırına takılmasın). */
async function user(username: string, fullName = `Kişi ${username}`, privacy?: 'public' | 'followers' | 'private'): Promise<User> {
  const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': `10.0.0.${++ipSeq}` };
  const res = await app.request(
    '/auth/signup',
    { method: 'POST', headers, body: JSON.stringify({ fullName, username, password: 'gizli-sifre1', bio: `${username} hakkında`, birthDate: '1990-01-01' }) },
    { DB: env.DB },
  );
  const json = (await res.json()) as Json;
  expect(res.status).toBe(201);
  if (privacy) expect((await call('PATCH', '/auth/me', json.token, { privacy })).status).toBe(200);
  return { id: json.user.id, token: json.token, username };
}

const search = async (u: User, q: string) => {
  const r = await call('GET', `/users/search?q=${encodeURIComponent(q)}`, u.token);
  expect(r.status).toBe(200);
  return r.json.users as Json[];
};
const names = (list: Json[]) => list.map((p) => p.username);
const follow = (a: User, b: User) => call('POST', `/users/${b.id}/follow`, a.token);
const accept = (me: User, from: User) => call('POST', `/me/follow-requests/${from.id}/accept`, me.token);
const view = async (viewer: User, target: User) => (await call('GET', `/users/${target.id}`, viewer.token)).json.user as Json;
const notifications = async (u: User) => (await call('GET', '/me/notifications', u.token)).json;

beforeEach(() => {
  clock = Date.UTC(2026, 11, 11, 12);
  env = createTestDb();
});

describe('arama (yalnızca kullanıcı adıyla)', () => {
  it('ad soyad ya da kullanıcı adının ortasıyla bulunmaz', async () => {
    const me = await user('arayan');
    await user('zeynep_k', 'Ayşe Demir');
    expect(await search(me, 'Ayşe')).toEqual([]);
    expect(await search(me, 'Demir')).toEqual([]);
    expect(await search(me, 'Ayşe Demir')).toEqual([]);
    expect(await search(me, 'eynep')).toEqual([]);
    expect(await search(me, '_k')).toEqual([]);
    expect(names(await search(me, 'zey'))).toEqual(['zeynep_k']);
  });

  it('tam eşleşme gizli hesabı da bulur, ön ek yalnızca herkese açıkları', async () => {
    const me = await user('arayan');
    await user('gizli1', 'Gizli', 'private');
    await user('gizli2', 'Takipçiye', 'followers');
    await user('gizli3', 'Açık');
    expect(names(await search(me, 'gizli'))).toEqual(['gizli3']);
    expect(names(await search(me, 'gizli1'))).toEqual(['gizli1']);
    expect(names(await search(me, 'GIZLI2'))).toEqual(['gizli2']);
    expect(names(await search(me, '@gizli3'))).toEqual(['gizli3']);
  });

  it('tam eşleşme önce, sonra kullanıcı adına göre sıralı; en çok 20', async () => {
    const me = await user('arayan');
    for (const n of ['ali', 'ali_c', 'alibaba', 'ali.b']) await user(n);
    expect(names(await search(me, 'ali'))).toEqual(['ali', 'ali.b', 'ali_c', 'alibaba']);
    expect(names(await search(me, 'ali_'))).toEqual(['ali_c']);
    for (let i = 0; i < 25; i++) await user(`ece${String(i).padStart(2, '0')}`);
    const list = await search(me, 'ece');
    expect(list).toHaveLength(20);
    expect(list[0].username).toBe('ece00');
  });

  it('LIKE joker karakterleri düz harf olarak aranır', async () => {
    const me = await user('arayan');
    await user('a_b1');
    await user('axb1');
    expect(names(await search(me, 'a_'))).toEqual(['a_b1']);
    expect(names(await search(me, 'a_b'))).toEqual(['a_b1']);
    expect(await search(me, 'a%')).toEqual([]);
    expect(await search(me, '%%')).toEqual([]);
    expect(await search(me, '__')).toEqual([]);
    expect(await search(me, 'a\\')).toEqual([]);
  });

  it('kendini bulmaz; 2 karakterden kısa arama boş', async () => {
    const me = await user('kendim');
    await user('kendi.si');
    expect(names(await search(me, 'kendim'))).toEqual([]);
    expect(names(await search(me, 'kendi'))).toEqual(['kendi.si']);
    expect(await search(me, 'k')).toEqual([]);
    expect(await search(me, '@k')).toEqual([]);
    expect(await search(me, '')).toEqual([]);
    expect((await call('GET', '/users/search', me.token)).json.users).toEqual([]);
  });

  it('aramada kullanıcı adı her zaman döner, diğer ayrıntılar gizliliğe uyar', async () => {
    const me = await user('arayan');
    await user('sakli', 'Saklı Kişi', 'private');
    const [hit] = await search(me, 'sakli');
    expect(hit).toMatchObject({ username: 'sakli', full_name: 'Saklı Kişi', privacy: 'private', can_see_details: false, follow_status: 'none', follows_me: false });
    expect(hit.bio).toBeUndefined();
  });

  it(`saatte en çok ${SEARCHES_PER_HOUR} arama (kişi başına)`, async () => {
    const a = await user('ali');
    const b = await user('bora');
    await user('gizli1', undefined, 'private');
    for (let i = 0; i < SEARCHES_PER_HOUR; i++) await search(a, `ar${i}`);
    // Kısa (boş dönen) arama sayılmaz ve engellenmez.
    expect((await call('GET', '/users/search?q=g', a.token)).status).toBe(200);
    const r = await call('GET', '/users/search?q=gizli1', a.token);
    expect(r.status).toBe(429);
    expect(r.json.error).toBe('too_many_attempts');
    expect(Number(r.headers.get('Retry-After'))).toBeGreaterThan(0);
    // Sınır kişi başına: başkası arayabilir.
    expect(names(await search(b, 'gizli1'))).toEqual(['gizli1']);
    clock += 60 * 60_000;
    expect(names(await search(a, 'gizli1'))).toEqual(['gizli1']);
  });

  it('oturum olmadan 401', async () => {
    const r = await call('GET', '/users/search?q=ali');
    expect(r.status).toBe(401);
    expect(r.json.error).toBe('not_signed_in');
  });
});

describe('herkese açık hesap', () => {
  it('takip anında başlar, istek ve bildirim oluşmaz', async () => {
    const a = await user('acik1');
    const b = await user('acik2');
    const r = await follow(a, b);
    expect(r.status).toBe(200);
    expect(r.json.follow_status).toBe('following');
    const istek = await call('GET', '/me/follow-requests', b.token);
    expect(istek.json.requests ?? istek.json.users ?? []).toHaveLength(0);
  });
});

describe('takip isteği', () => {
  it('istek gönderir, karşı tarafa bildirim düşer, tekrar göndermek yenisini açmaz', async () => {
    const a = await user('ali', undefined, 'private');
    const b = await user('veli', undefined, 'private');
    const r = await follow(a, b);
    expect(r.status).toBe(200);
    expect(r.json.follow_status).toBe('requested');
    expect((await follow(a, b)).json.follow_status).toBe('requested');

    const n = await notifications(b);
    expect(n.unread).toBe(1);
    expect(n.notifications).toHaveLength(1);
    expect(n.notifications[0]).toMatchObject({ type: 'follow_request', read: false, user: { id: a.id, full_name: 'Kişi ali', follow_status: 'none', follows_me: false } });
    const row = env.raw.prepare('SELECT payload FROM notifications').get() as { payload: string };
    expect(JSON.parse(row.payload)).toEqual({ from: a.id });

    // İstek kabul edilmeden takip başlamaz.
    expect((await call('GET', '/me/following', a.token)).json.users).toEqual([]);
    expect((await view(a, b)).follow_status).toBe('requested');
    expect((await view(b, a)).follows_me).toBe(false);

    const reqs = (await call('GET', '/me/follow-requests', b.token)).json.requests;
    expect(reqs).toHaveLength(1);
    expect(reqs[0]).toMatchObject({ id: a.id, requested_at: clock });
  });

  it('gelen istekler yeniden eskiye', async () => {
    const me = await user('hedef', undefined, 'private');
    const a = await user('birinci', undefined, 'private');
    const b = await user('ikinci', undefined, 'private');
    await follow(a, me);
    clock += 1000;
    await follow(b, me);
    const reqs = (await call('GET', '/me/follow-requests', me.token)).json.requests as Json[];
    expect(reqs.map((p) => p.id)).toEqual([b.id, a.id]);
  });

  it('kabul edince takip başlar, isteyene bildirim gider', async () => {
    const a = await user('ali', undefined, 'private');
    const b = await user('veli', undefined, 'private');
    await follow(a, b);
    const r = await accept(b, a);
    expect(r.json).toEqual({ ok: true });
    expect((await call('GET', '/me/follow-requests', b.token)).json.requests).toEqual([]);

    expect((await call('GET', '/me/following', a.token)).json.users.map((p: Json) => p.id)).toEqual([b.id]);
    const followers = (await call('GET', '/me/followers', b.token)).json.users;
    expect(followers).toHaveLength(1);
    expect(followers[0]).toMatchObject({ id: a.id, follows_me: true, follow_status: 'none' });

    const n = await notifications(a);
    expect(n.unread).toBe(1);
    expect(n.notifications[0]).toMatchObject({ type: 'follow_accepted', read: false, user: { id: b.id, follow_status: 'following' } });
    expect(JSON.parse((env.raw.prepare("SELECT payload FROM notifications WHERE type = 'follow_accepted'").get() as { payload: string }).payload)).toEqual({ by: b.id });

    expect((await view(a, b)).follow_status).toBe('following');
    expect((await follow(a, b)).json.follow_status).toBe('following');
    // Takip edilirken yeni istek ve bildirim açılmaz.
    expect((await notifications(b)).notifications).toHaveLength(1);
    // İkinci kabul: istek yok.
    const again = await accept(b, a);
    expect(again.status).toBe(404);
    expect(again.json.error).toBe('request_not_found');
  });

  it('takip yazılamazsa istek kaybolmaz (kabul tek işlem)', async () => {
    const a = await user('ali', undefined, 'private');
    const b = await user('veli', undefined, 'private');
    await follow(a, b);
    env.raw.exec("CREATE TRIGGER takip_hatasi BEFORE INSERT ON follows BEGIN SELECT RAISE(ABORT, 'takip yazılamadı'); END");
    expect((await accept(b, a)).status).toBe(500);
    env.raw.exec('DROP TRIGGER takip_hatasi');
    expect((await call('GET', '/me/follow-requests', b.token)).json.requests.map((p: Json) => p.id)).toEqual([a.id]);
    expect((await accept(b, a)).status).toBe(200);
    expect((await call('GET', '/me/following', a.token)).json.users.map((p: Json) => p.id)).toEqual([b.id]);
  });

  it('reddedince istek sessizce silinir', async () => {
    const a = await user('ali', undefined, 'private');
    const b = await user('veli', undefined, 'private');
    await follow(a, b);
    const r = await call('POST', `/me/follow-requests/${a.id}/reject`, b.token);
    expect(r.json).toEqual({ ok: true });
    expect((await call('GET', '/me/follow-requests', b.token)).json.requests).toEqual([]);
    expect((await view(a, b)).follow_status).toBe('none');
    expect((await notifications(a)).notifications).toEqual([]);
    expect((await call('GET', '/me/following', a.token)).json.users).toEqual([]);
    expect((await call('POST', `/me/follow-requests/${a.id}/reject`, b.token)).status).toBe(404);
    // Yeniden istek gönderilebilir.
    expect((await follow(a, b)).json.follow_status).toBe('requested');
  });

  it('isteği geri çekince okunmamış istek bildirimi de kalkar', async () => {
    const a = await user('ali', undefined, 'private');
    const b = await user('veli', undefined, 'private');
    await follow(a, b);
    const r = await call('DELETE', `/users/${b.id}/follow`, a.token);
    expect(r.json).toEqual({ follow_status: 'none' });
    expect((await call('GET', '/me/follow-requests', b.token)).json.requests).toEqual([]);
    expect(await notifications(b)).toEqual({ notifications: [], unread: 0 });
    expect((await accept(b, a)).status).toBe(404);
  });

  it('okunmuş istek bildirimi geri çekmede kalır', async () => {
    const a = await user('ali', undefined, 'private');
    const b = await user('veli', undefined, 'private');
    await follow(a, b);
    await call('POST', '/me/notifications/read', b.token);
    await call('DELETE', `/users/${b.id}/follow`, a.token);
    const n = await notifications(b);
    expect(n.unread).toBe(0);
    expect(n.notifications).toHaveLength(1);
  });

  it('takibi bırakır', async () => {
    const a = await user('ali', undefined, 'private');
    const b = await user('veli', undefined, 'private');
    await follow(a, b);
    await accept(b, a);
    expect((await call('DELETE', `/users/${b.id}/follow`, a.token)).json.follow_status).toBe('none');
    expect((await call('GET', '/me/following', a.token)).json.users).toEqual([]);
    expect((await call('GET', '/me/followers', b.token)).json.users).toEqual([]);
    // Tekrar bırakmak da sorun değil.
    expect((await call('DELETE', `/users/${b.id}/follow`, a.token)).json.follow_status).toBe('none');
  });

  it('takipçiyi çıkarır', async () => {
    const a = await user('ali', undefined, 'private');
    const b = await user('veli', undefined, 'private');
    await follow(a, b);
    await accept(b, a);
    expect((await call('DELETE', `/me/followers/${a.id}`, b.token)).json).toEqual({ ok: true });
    expect((await call('GET', '/me/followers', b.token)).json.users).toEqual([]);
    expect((await view(a, b)).follow_status).toBe('none');
    expect((await call('DELETE', `/me/followers/${a.id}`, b.token)).json).toEqual({ ok: true });
  });

  it('takip listeleri yeniden eskiye', async () => {
    const me = await user('ben', undefined, 'private');
    const x = await user('xxx', undefined, 'private');
    const y = await user('yyy', undefined, 'private');
    await follow(me, x);
    await accept(x, me);
    clock += 1000;
    await follow(me, y);
    await accept(y, me);
    expect((await call('GET', '/me/following', me.token)).json.users.map((p: Json) => p.id)).toEqual([y.id, x.id]);
  });

  it('kendini takip edemez; olmayan kişi 404', async () => {
    const a = await user('ali', undefined, 'private');
    const self = await follow(a, a);
    expect(self.status).toBe(400);
    expect(self.json.error).toBe('cannot_follow_self');
    const missing = await call('POST', '/users/3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b/follow', a.token);
    expect(missing.status).toBe(404);
    expect(missing.json.error).toBe('user_not_found');
    expect((await call('POST', '/users/bozuk-kimlik/follow', a.token)).json.error).toBe('user_not_found');
    expect((await call('POST', '/me/follow-requests/3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b/accept', a.token)).json.error).toBe('request_not_found');
    expect((await call('POST', '/me/follow-requests/bozuk/reject', a.token)).json.error).toBe('request_not_found');
  });

  it(`saatte en çok ${FOLLOW_REQUESTS_PER_HOUR} yeni istek`, async () => {
    const a = await user('ali', undefined, 'private');
    const target = await user('hedef', undefined, 'private');
    const now = clock;
    // Hedef kişileri doğrudan veritabanına ekle (hızlı olsun).
    const ins = env.raw.prepare("INSERT INTO users (id, username, password_hash, display_name, created_at) VALUES (?, ?, 'x', 'X', ?)");
    const ids: string[] = [];
    for (let i = 0; i < FOLLOW_REQUESTS_PER_HOUR; i++) {
      const id = crypto.randomUUID();
      ins.run(id, `toplu${i}`, now);
      ids.push(id);
    }
    for (const id of ids) expect((await call('POST', `/users/${id}/follow`, a.token)).status).toBe(200);
    // Var olan isteği tekrarlamak sınırı harcamaz ve engellenmez.
    expect((await call('POST', `/users/${ids[0]}/follow`, a.token)).status).toBe(200);
    const r = await follow(a, target);
    expect(r.status).toBe(429);
    expect(r.json.error).toBe('too_many_attempts');
    expect(Number(r.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect((await notifications(target)).notifications).toEqual([]);
    clock += 60 * 60_000;
    expect((await follow(a, target)).json.follow_status).toBe('requested');
  });

  it(`aynı kişiye 24 saatte en çok ${FOLLOW_REQUESTS_PER_TARGET_PER_DAY} yeni istek`, async () => {
    const a = await user('ali', undefined, 'private');
    const b = await user('bora', undefined, 'private');
    const c = await user('cem', undefined, 'private');
    for (let i = 0; i < FOLLOW_REQUESTS_PER_TARGET_PER_DAY; i++) {
      expect((await follow(a, b)).json.follow_status).toBe('requested');
      // Bekleyen isteği tekrarlamak serbest ve sayılmaz.
      expect((await follow(a, b)).json.follow_status).toBe('requested');
      expect((await call('DELETE', `/users/${b.id}/follow`, a.token)).status).toBe(200);
    }
    const r = await follow(a, b);
    expect(r.status).toBe(429);
    expect(r.json.error).toBe('too_many_attempts');
    expect(Number(r.headers.get('Retry-After'))).toBeGreaterThan(0);
    // Başka kişiye istek ve başkasının aynı kişiye isteği etkilenmez.
    expect((await follow(a, c)).json.follow_status).toBe('requested');
    expect((await follow(c, b)).json.follow_status).toBe('requested');
    clock += 24 * 60 * 60_000;
    expect((await follow(a, b)).json.follow_status).toBe('requested');
  });

  it('oturum olmadan tüm kişi uçları 401', async () => {
    const a = await user('ali', undefined, 'private');
    const paths: Array<[string, string]> = [
      ['GET', `/users/${a.id}`],
      ['POST', `/users/${a.id}/follow`],
      ['DELETE', `/users/${a.id}/follow`],
      ['GET', '/me/follow-requests'],
      ['POST', `/me/follow-requests/${a.id}/accept`],
      ['POST', `/me/follow-requests/${a.id}/reject`],
      ['DELETE', `/me/followers/${a.id}`],
      ['GET', '/me/following'],
      ['GET', '/me/followers'],
      ['GET', '/me/notifications'],
      ['POST', '/me/notifications/read'],
    ];
    for (const [m, p] of paths) {
      const r = await call(m, p, 'bozuk-anahtar-bozuk-anahtar');
      expect(r.status, `${m} ${p}`).toBe(401);
      expect(r.json.error).toBe('not_signed_in');
    }
  });
});

describe('profil gizliliği', () => {
  it('herkese açık: herkes ayrıntıları görür', async () => {
    const a = await user('acik');
    const v = await user('bakan');
    expect(await view(v, a)).toMatchObject({
      username: 'acik',
      bio: 'acik hakkında',
      privacy: 'public',
      can_see_details: true,
      followers_count: 0,
      following_count: 0,
      follow_status: 'none',
    });
  });

  it('takipçilere açık: yalnızca kabul edilmiş takipçi görür', async () => {
    const o = await user('sahip', 'Sahip', 'followers');
    const v = await user('bakan');
    const hidden = { full_name: 'Sahip', username: null, bio: null, followers_count: null, following_count: null, can_see_details: false };
    expect(await view(v, o)).toMatchObject(hidden);
    await follow(v, o);
    expect(await view(v, o)).toMatchObject({ ...hidden, follow_status: 'requested' });
    await accept(o, v);
    expect(await view(v, o)).toMatchObject({ username: 'sahip', bio: 'sahip hakkında', followers_count: 1, following_count: 0, can_see_details: true, follow_status: 'following' });
    // Sahibin bu kişiyi takip etmesi (ters yön) yetmez.
    const w = await user('diger');
    await follow(o, w);
    await accept(w, o);
    expect(await view(w, o)).toMatchObject({ ...hidden, follows_me: true });
  });

  it('gizli: kabul edilmiş takipçi de yalnızca ad ve fotoğrafı görür', async () => {
    const o = await user('sahip', 'Sahip', 'private');
    const v = await user('bakan');
    await follow(v, o);
    await accept(o, v);
    const seen = await view(v, o);
    expect(seen).toMatchObject({ id: o.id, full_name: 'Sahip', avatar_url: null, username: null, bio: null, followers_count: null, following_count: null, can_see_details: false, follow_status: 'following' });
    expect(seen.birth_date).toBeUndefined();
    // Listelerde de kullanıcı adı gizli.
    expect((await call('GET', '/me/following', v.token)).json.users[0]).toMatchObject({ id: o.id, username: null, can_see_details: false });
  });

  it('kendi profilini her zaman tam görür', async () => {
    const o = await user('sahip', 'Sahip', 'private');
    expect(await view(o, o)).toMatchObject({ username: 'sahip', bio: 'sahip hakkında', can_see_details: true, followers_count: 0, follow_status: 'none' });
  });

  it('olmayan ya da bozuk kimlik 404', async () => {
    const v = await user('bakan');
    for (const id of ['3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b', 'bozuk', 'search2']) {
      const r = await call('GET', `/users/${id}`, v.token);
      expect(r.status).toBe(404);
      expect(r.json.error).toBe('user_not_found');
    }
  });
});

describe('bildirimler', () => {
  it('okundu işaretler, silinen kişi null, bilinmeyen tür kişisiz döner', async () => {
    const a = await user('ali');
    const b = await user('veli', undefined, 'private');
    await follow(a, b);
    env.raw
      .prepare("INSERT INTO notifications (id, user_id, type, payload, created_at) VALUES ('n-x', ?, 'yeni_tur', '{\"from\":\"x\"}', ?)")
      .run(b.id, clock + 1);
    let n = await notifications(b);
    expect(n.unread).toBe(2);
    expect(n.notifications.map((x: Json) => x.type)).toEqual(['yeni_tur', 'follow_request']);
    expect(n.notifications[0].user).toBeNull();

    expect((await call('POST', '/me/notifications/read', b.token)).json).toEqual({ ok: true });
    n = await notifications(b);
    expect(n.unread).toBe(0);
    expect(n.notifications.every((x: Json) => x.read)).toBe(true);

    // İstek gönderen hesap silinirse istek de gider, bildirimde kişi null olur.
    env.raw.prepare('DELETE FROM users WHERE id = ?').run(a.id);
    n = await notifications(b);
    expect(n.notifications.find((x: Json) => x.type === 'follow_request').user).toBeNull();
    expect((await call('GET', '/me/follow-requests', b.token)).json.requests).toEqual([]);
  });

  it('en son 50 bildirim', async () => {
    const b = await user('veli');
    const ins = env.raw.prepare("INSERT INTO notifications (id, user_id, type, payload, created_at) VALUES (?, ?, 'yeni_tur', NULL, ?)");
    for (let i = 0; i < 60; i++) ins.run(`n${i}`, b.id, clock + i);
    const n = await notifications(b);
    expect(n.notifications).toHaveLength(50);
    expect(n.notifications[0].id).toBe('n59');
    expect(n.unread).toBe(60);
  });
});

describe('/auth/me gizlilik', () => {
  it('varsayılan herkese açık; değiştirilebilir; geçersiz değer 400', async () => {
    const a = await user('ali');
    expect((await call('GET', '/auth/me', a.token)).json.user.privacy).toBe('public');
    expect((await call('PATCH', '/auth/me', a.token, { privacy: 'followers' })).json.user.privacy).toBe('followers');
    expect((await call('GET', '/auth/me', a.token)).json.user.privacy).toBe('followers');
    const bad = await call('PATCH', '/auth/me', a.token, { privacy: 'herkes' });
    expect(bad.status).toBe(400);
    expect(bad.json.error).toBe('invalid_privacy');
    expect((await call('PATCH', '/auth/me', a.token, { privacy: null })).json.error).toBe('invalid_privacy');
    expect((await call('PATCH', '/auth/me', a.token, { privacy: 'private' })).json.user.privacy).toBe('private');
    // Diğer alanlar gizliliği bozmaz.
    expect((await call('PATCH', '/auth/me', a.token, { bio: 'yeni' })).json.user.privacy).toBe('private');
    const signin = await call('POST', '/auth/signin', undefined, { username: 'ali', password: 'gizli-sifre1' });
    expect(signin.json.user.privacy).toBe('private');
  });
});

describe('burç', () => {
  it('sınır günleri; geçersiz tarih null', () => {
    const cases = { '1990-01-19': 'capricorn', '1990-01-20': 'aquarius', '1992-02-29': 'pisces', '1990-07-23': 'leo', '1990-12-21': 'sagittarius', '1990-12-22': 'capricorn' };
    for (const [d, z] of Object.entries(cases)) expect(zodiacOf(d)).toBe(z);
    expect([zodiacOf(null), zodiacOf('x')]).toEqual([null, null]);
  });

  it('açık profilde yalnız burç görünür, doğum tarihi görünmez; gizlide ikisi de yok', async () => {
    const a = await user('burcbakan');
    const acik = await user('burcacik');
    const gizli = await user('burcgizli', undefined, 'private');
    const v = (await call('GET', `/users/${acik.id}`, a.token)).json.user;
    expect(v.zodiac).toBe('capricorn');
    expect(JSON.stringify(v)).not.toContain('1990-01-01');
    expect((await call('GET', `/users/${gizli.id}`, a.token)).json.user.zodiac).toBeNull();
  });
});
