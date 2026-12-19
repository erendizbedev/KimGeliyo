import { beforeEach, describe, expect, it } from 'vitest';

import { COVER_MAX_BYTES } from '../src/events';
import { DAILY_INVITE_HIGH, dailyInviteLimit, NEW_ACCOUNT_DAILY_INVITES, PREMIUM_OPEN_EVENT_CAP, TYPE_MONTH_LIMIT } from '../src/limits';
import { harness, HOUR, type User } from './helpers';

const h = harness();
const { call, user, follow, createEvent } = h;

beforeEach(() => h.reset());

const png = (size = 64) => {
  const b = Buffer.alloc(size, 7);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
  return b;
};

describe('profil: city ve favorite_reasons', () => {
  it('kayıtta city alınır, güncellenir ve okunur', async () => {
    const res = await h.app.request(
      '/auth/signup',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fullName: 'Ece', username: 'ece', password: 'gizli-sifre1', city: '  İzmir ' }) },
      { DB: h.state.env.DB },
    );
    const j = (await res.json()) as any;
    expect(res.status).toBe(201);
    expect(j.user).toMatchObject({ city: 'İzmir', favorite_reasons: [] });
    const t = j.token as string;
    expect((await call('PATCH', '/auth/me', t, { city: 'x'.repeat(41) })).json.error).toBe('city_too_long');
    expect((await call('PATCH', '/auth/me', t, { city: 5 })).json.error).toBe('invalid_city');
    expect((await call('PATCH', '/auth/me', t, { favorite_reasons: ['kahve', 'yok-boyle'] })).json.error).toBe('invalid_favorite_reasons');
    expect((await call('PATCH', '/auth/me', t, { favorite_reasons: ['kahve', 'konser', 'kamp', 'sinema'] })).json.error).toBe('too_many_favorite_reasons');
    const ok = await call('PATCH', '/auth/me', t, { favorite_reasons: ['kahve', 'konser', 'kahve'], city: '' });
    expect(ok.status).toBe(200);
    expect(ok.json.user).toMatchObject({ city: null, favorite_reasons: ['kahve', 'konser'] });
    expect((await call('GET', '/auth/me', t)).json.user.favorite_reasons).toEqual(['kahve', 'konser']);
    expect((await call('PATCH', '/auth/me', t, { favorite_reasons: [] })).json.user.favorite_reasons).toEqual([]);
  });

  it('başkasının profilinde gizlilik kuralı (bio gibi)', async () => {
    const a = await user('ali');
    const gizli = await user('gizli', 'private');
    const acik = await user('acik');
    for (const u of [gizli, acik]) await call('PATCH', '/auth/me', u.token, { city: 'Ankara', favorite_reasons: ['kamp'] });
    expect((await call('GET', `/users/${acik.id}`, a.token)).json.user).toMatchObject({ city: 'Ankara', favorite_reasons: ['kamp'] });
    expect((await call('GET', `/users/${gizli.id}`, a.token)).json.user).toMatchObject({ city: null, favorite_reasons: null });
  });
});

describe('etkinlik kapak görseli', () => {
  it('kaydeder; detayda tam görsel, listede yalnızca has_cover', async () => {
    const o = await user('fambo');
    const ali = await user('ali');
    await follow(o, ali);
    const data = `data:image/png;base64,${png().toString('base64')}`;
    const r = await createEvent(o, [ali], { cover_image: data });
    expect(r.status).toBe(201);
    expect(r.json.event).toMatchObject({ has_cover: true, cover_image: data });
    const list = (await call('GET', '/events', ali.token)).json.events;
    expect(list[0].has_cover).toBe(true);
    expect('cover_image' in list[0]).toBe(false);
    expect((await call('GET', `/events/${r.json.event.id}`, ali.token)).json.event.cover_image).toBe(data);
    const none = await createEvent(o, [ali], { reason: 'kamp' });
    expect(none.json.event).toMatchObject({ has_cover: false, cover_image: null });
  });

  it('geçersiz ya da büyük görsel → 400 invalid_cover_image', async () => {
    const o = await user('fambo');
    const ali = await user('ali');
    await follow(o, ali);
    for (const cover_image of ['data:image/png;base64,QUJD', 42, png(COVER_MAX_BYTES + 1).toString('base64'), Buffer.from('GIF89a....').toString('base64')]) {
      expect((await createEvent(o, [ali], { cover_image })).json.error).toBe('invalid_cover_image');
    }
  });
});

describe('etkinlik sınırları (9.18)', () => {
  async function setup(name = 'fambo', aged = true) {
    const o = await user(name);
    const ali = await user('ali');
    await follow(o, ali);
    if (aged) h.age(o);
    return { o, ali };
  }

  it(`aynı sebep + ay en çok ${TYPE_MONTH_LIMIT}; silinen sayılır, biten yer açar`, async () => {
    const { o, ali } = await setup();
    const ids: string[] = [];
    for (let i = 0; i < TYPE_MONTH_LIMIT; i++) ids.push((await createEvent(o, [ali], { starts_at: h.state.clock + (i + 1) * HOUR })).json.event.id);
    const r = await createEvent(o, [ali]);
    expect(r.status).toBe(403);
    expect(r.json).toEqual({ error: 'type_month_limit_reached', limit: TYPE_MONTH_LIMIT, reason: 'kahve', month: '2026-12' });
    expect((await createEvent(o, [ali], { reason: 'kamp' })).status).toBe(201);
    expect((await createEvent(o, [ali], { starts_at: Date.UTC(2027, 0, 5) })).status).toBe(201);
    // Silmek yer açmaz.
    expect((await call('DELETE', `/events/${ids[4]}`, o.token)).status).toBe(200);
    expect((await createEvent(o, [ali])).json.error).toBe('type_month_limit_reached');
    // İlk etkinliğin saati geçince yer açılır.
    h.state.clock += HOUR + 1;
    expect((await createEvent(o, [ali], { starts_at: h.state.clock + 10 * HOUR })).status).toBe(201);
  });

  it('ay, etkinliğin tarihine göre (Türkiye saati)', async () => {
    const { o, ali } = await setup('fambo', false);
    // 31 Aralık 21:30 UTC = 1 Ocak 00:30 TR → Ocak sayılır.
    const jan = Date.UTC(2026, 11, 31, 21, 30);
    await createEvent(o, [ali], { starts_at: jan });
    await createEvent(o, [ali], { starts_at: jan + HOUR });
    const r = await createEvent(o, [ali], { starts_at: jan + 2 * HOUR });
    expect(r.json).toMatchObject({ error: 'type_month_limit_reached', limit: 2, month: '2027-01' });
    expect((await createEvent(o, [ali])).status).toBe(201); // Aralık ayrı
  });

  it(`Premium açık etkinlik tavanı ${PREMIUM_OPEN_EVENT_CAP}`, async () => {
    const { o, ali } = await setup();
    const reasons = ['kahve', 'kamp', 'sinema', 'konser'];
    for (let i = 0; i < PREMIUM_OPEN_EVENT_CAP; i++) expect((await createEvent(o, [ali], { reason: reasons[i % 4] })).status).toBe(201);
    const r = await createEvent(o, [ali], { reason: 'piknik' });
    expect(r.status).toBe(403);
    expect(r.json).toEqual({ error: 'open_event_cap_reached', limit: PREMIUM_OPEN_EVENT_CAP });
  });

  it(`yeni hesapta günlük davet ${NEW_ACCOUNT_DAILY_INVITES}; ertesi gün yenilenir`, async () => {
    const { o, ali } = await setup('fambo', false);
    const others: User[] = [ali];
    for (let i = 0; i < NEW_ACCOUNT_DAILY_INVITES; i++) {
      const u = await user(`kisi${i}`);
      await follow(o, u);
      others.push(u);
    }
    let r = await createEvent(o, others);
    expect(r.status).toBe(429);
    expect(r.json).toEqual({ error: 'daily_invite_limit_reached', limit: NEW_ACCOUNT_DAILY_INVITES, resets_at: Date.UTC(2026, 11, 11, 21) });
    expect((await createEvent(o, others.slice(0, NEW_ACCOUNT_DAILY_INVITES))).status).toBe(201);
    r = await createEvent(o, [ali], { reason: 'kamp' });
    expect(r.json.error).toBe('daily_invite_limit_reached');
    h.state.clock = Date.UTC(2026, 11, 11, 21);
    expect((await createEvent(o, [ali], { reason: 'kamp' })).status).toBe(201);
  });

  it('eski hesapta puana göre sınır (başlangıç puanı 100 → 100/gün)', async () => {
    const { o, ali } = await setup();
    h.state.env.raw.prepare("INSERT INTO invite_daily (user_id, day, used) VALUES (?, '2026-12-11', ?)").run(o.id, DAILY_INVITE_HIGH);
    expect((await createEvent(o, [ali])).json).toMatchObject({ error: 'daily_invite_limit_reached', limit: DAILY_INVITE_HIGH });
    expect([dailyInviteLimit(false, 29), dailyInviteLimit(false, 30), dailyInviteLimit(false, 69), dailyInviteLimit(false, 70), dailyInviteLimit(true, 500)]).toEqual([30, 50, 50, 100, 20]);
  });

  it('aylık hak dolunca ayrılan davet hakkı geri verilir', async () => {
    const { o, ali } = await setup('ucretsiz');
    await createEvent(o, [ali]);
    await createEvent(o, [ali], { reason: 'kamp' });
    expect((await createEvent(o, [ali], { reason: 'sinema' })).json.error).toBe('monthly_limit_reached');
    expect(h.state.env.raw.prepare('SELECT used FROM invite_daily WHERE user_id = ?').get(o.id)).toEqual({ used: 2 });
  });
});
