/** Premium özellikler: tekrarlayan etkinlik, grup geçmişi, profil süsleri ve puan geçmişi. */
import { beforeEach, describe, expect, it } from 'vitest';

import worker from '../src/index';
import { nextOccurrence, runSeries, trDay } from '../src/series';
import { harness, HOUR, START, type Json, type User } from './helpers';

const h = harness();
const { call, user, follow, createEvent, notifications } = h;
const DAY = 24 * HOUR;
const raw = () => h.state.env.raw;
const tr = (y: number, m: number, d: number, hh = 20, mm = 30) => Date.UTC(y, m - 1, d, hh - 3, mm);
const premium = (u: User, expires: number | null = null) =>
  raw().prepare("INSERT OR REPLACE INTO entitlements  VALUES (?, 'premium', ?, 0)").run(u.id, expires);
const cron = () => runSeries({ DB: h.state.env.DB }, h.state.clock);
const occurrences = () => raw().prepare('SELECT * FROM events WHERE series_id IS NOT NULL ORDER BY series_id, series_no').all() as Json[];
const patch = (u: User, id: string, b: Json) => call('PATCH', `/events/${id}`, u.token, b);

let ali: User, veli: User, can: User;
beforeEach(async () => {
  h.reset();
  [ali, veli, can] = [await user('ali'), await user('veli'), await user('can')];
  await follow(ali, veli);
  await follow(ali, can);
  premium(ali);
});

async function weekly(extra: Json = {}) {
  const r = await createEvent(ali, [veli, can], { repeat: 'weekly', ...extra });
  expect(r.status).toBe(201);
  return r.json.event as Json;
}

describe('sonraki tekrarın saati', () => {
  it('haftalık ve iki haftalık; geçmiş atlanır, iki haftalıkta sıra bozulmaz', () => {
    const s = tr(2026, 12, 11);
    expect(nextOccurrence(s, 'weekly', 11, s)).toBe(tr(2026, 12, 18));
    expect(nextOccurrence(s, 'weekly', 11, tr(2026, 12, 18))).toBe(tr(2026, 12, 25));
    expect(nextOccurrence(s, 'biweekly', 11, s)).toBe(tr(2026, 12, 25));
    expect(nextOccurrence(s, 'biweekly', 11, tr(2026, 12, 26))).toBe(tr(2027, 1, 8));
    expect(nextOccurrence(s, 'weekly', 11, s - DAY)).toBe(tr(2026, 12, 18));
  });

  it('aylık: ayın son günü, kayma yok, artık yıl, geçmiş ve Türkiye gece yarısı', () => {
    const got: number[] = [];
    let s = tr(2027, 1, 31);
    for (let i = 0; i < 4; i++) got.push((s = nextOccurrence(s, 'monthly', 31, s)));
    expect(got).toEqual([tr(2027, 2, 28), tr(2027, 3, 31), tr(2027, 4, 30), tr(2027, 5, 31)]);
    expect(nextOccurrence(tr(2028, 1, 30), 'monthly', 30, 0)).toBe(tr(2028, 2, 29));
    expect(nextOccurrence(tr(2026, 12, 31), 'monthly', 31, tr(2027, 2, 28))).toBe(tr(2027, 3, 31));
    expect(nextOccurrence(tr(2026, 12, 31), 'monthly', 31, tr(2027, 2, 28) - 1)).toBe(tr(2027, 2, 28));
    // 1 Ocak 00:30 Türkiye = 31 Aralık 21:30 UTC.
    const gece = tr(2027, 1, 1, 0, 30);
    expect(trDay(gece)).toBe(1);
    expect(nextOccurrence(gece, 'monthly', 1, gece)).toBe(tr(2027, 2, 1, 0, 30));
  });
});

describe('tekrarlayan etkinlik', () => {
  it('kurulum: doğrulama, Premium, alanlar; davetli görür ama durduramaz', async () => {
    expect((await createEvent(ali, [], { repeat: 'daily' })).json.error).toBe('invalid_repeat');
    const free = await createEvent(veli, [], { repeat: 'weekly' });
    expect([free.status, free.json.error]).toEqual([403, 'premium_required']);
    const plain = (await createEvent(ali, [], { repeat: null })).json.event;
    expect([plain.series, plain.permissions.can_stop_series]).toEqual([null, false]);
    const e = await weekly();
    expect(e.series).toEqual({ id: expect.any(String), repeat: 'weekly', active: true, next_starts_at: START + HOUR + 7 * DAY });
    expect(e.permissions.can_stop_series).toBe(true);
    const guest = (await call('GET', `/events/${e.id}`, veli.token)).json.event;
    expect([guest.series, guest.permissions.can_stop_series]).toEqual([e.series, false]);
    expect((await patch(veli, e.id, { repeat: null })).json.error).toBe('not_owner');
  });

  it('kapatınca sonraki kurulur: alanlar kopyalanır, yanıtlar sıfırlanır, engelli ve kod gelmez, hak düşmez; cron tekrar kurmaz', async () => {
    const e = await weekly({ title: 'Çarşamba', details: 'd', notes: 'n', parola: 'gizli', invite_card_id: 'kahve-fincan', location: { name: 'Kafe', address: 'Moda' } });
    await call('POST', `/events/${e.id}/invite-link`, ali.token);
    await call('POST', `/events/${e.id}/rsvp`, veli.token, { rsvp: 'going' });
    await call('POST', `/users/${ali.id}/block`, can.token);
    const quota = raw().prepare('SELECT used FROM event_quota WHERE user_id = ?').get(ali.id);
    h.state.clock += 2 * HOUR;
    const closed = await call('POST', `/events/${e.id}/close`, ali.token);
    expect(closed.status).toBe(200);
    const [first, next] = occurrences();
    expect(next).toMatchObject({ title: 'Çarşamba', reason: 'kahve', details: 'd', notes: 'n', location_name: 'Kafe', location_address: 'Moda', invite_card_id: 'kahve-fincan', invite_code: null, closed_at: null, series_no: 2 });
    expect(next.starts_at).toBe(e.starts_at + 7 * DAY);
    expect(next.parola_hash).toBe(first.parola_hash);
    expect(closed.json.event.series.next_starts_at).toBe(next.starts_at);
    const got = (await call('GET', `/events/${next.id}`, veli.token)).json.event;
    expect(got.invitees.map((i: Json) => [i.id, i.rsvp])).toEqual([[veli.id, 'pending']]);
    expect((await notifications(veli)).notifications.filter((n) => n.type === 'event_invite').map((n) => n.event.id)).toContain(next.id);
    expect(raw().prepare('SELECT used FROM event_quota WHERE user_id = ?').get(ali.id)).toEqual(quota);
    expect([await cron(), await cron(), occurrences().length]).toEqual([0, 0, 2]);
  });

  it('kapatılmazsa cron kurar; iki kez ve sonradan kapatma çift kurmaz; geçmiş tekrarlar atlanır', async () => {
    const e = await weekly();
    expect(await cron()).toBe(0);
    h.state.clock = e.starts_at + 15 * DAY;
    expect([await cron(), await cron()]).toEqual([1, 0]);
    expect((await call('POST', `/events/${e.id}/close`, ali.token)).status).toBe(200);
    expect(occurrences().map((o) => o.starts_at)).toEqual([e.starts_at, e.starts_at + 21 * DAY]);
    const s = occurrences()[1];
    expect(() => raw().prepare("INSERT INTO events (id, owner_id, reason, title, starts_at, created_at, series_id, series_no) VALUES ('x', ?, 'kahve', 't', 1, 1, ?, 2)").run(ali.id, s.series_id)).toThrow(/UNIQUE/);
  });

  it('aynı anda kapatma ve cron: tek tekrar', async () => {
    const e = await weekly();
    h.state.clock += 2 * HOUR;
    await Promise.all([runSeries({ DB: h.state.env.DB }, h.state.clock), call('POST', `/events/${e.id}/close`, ali.token)]);
    expect(occurrences().map((o) => o.series_no)).toEqual([1, 2]);
  });

  it('Premium bitince beklemede kalır, dönünce gelecek tarihle sürer', async () => {
    premium(ali, START + HOUR);
    const e = await weekly();
    h.state.clock += 2 * HOUR;
    const r = await call('POST', `/events/${e.id}/close`, ali.token);
    expect([r.status, r.json.event.series.active]).toEqual([200, true]);
    expect([await cron(), occurrences().length]).toEqual([0, 1]);
    h.state.clock += 10 * DAY;
    premium(ali);
    expect(await cron()).toBe(1);
    expect(occurrences()[1].starts_at).toBe(e.starts_at + 14 * DAY);
  });

  it('durdurma Premium istemez ve kapanmış etkinlikte de olur; aylık istek yeni kural kurar', async () => {
    const e = await weekly();
    raw().prepare('DELETE FROM entitlements').run();
    expect((await patch(ali, e.id, { repeat: 'monthly' })).json.error).toBe('premium_required');
    expect((await patch(ali, e.id, { repeat: 'weekly', title: 'Yeni' })).status).toBe(200);
    const off = (await patch(ali, e.id, { repeat: null })).json.event;
    expect([off.series.active, off.series.next_starts_at, off.permissions.can_stop_series]).toEqual([false, null, false]);
    premium(ali);
    const on = (await patch(ali, e.id, { repeat: 'monthly' })).json.event;
    expect(on.series).toMatchObject({ id: e.series.id, repeat: 'monthly', active: true, next_starts_at: Date.UTC(2027, 0, 11, 13) });
    h.state.clock += 2 * HOUR;
    await call('POST', `/events/${e.id}/close`, ali.token);
    expect((await patch(ali, e.id, { repeat: null })).json.event.series.active).toBe(false);
    expect((await patch(ali, e.id, { repeat: null, title: 'x' })).json.error).toBe('event_closed');
    h.state.clock += 90 * DAY;
    expect([await cron(), occurrences().length]).toEqual([0, 2]);
  });

  it('tek etkinlik seriye çevrilir; saat değişince seri yeni saati izler, ay sonu günü korunur', async () => {
    const e = (await createEvent(ali, [veli], { starts_at: tr(2027, 1, 31) })).json.event;
    expect((await patch(ali, e.id, { repeat: 'x' })).json.error).toBe('invalid_repeat');
    expect((await patch(ali, e.id, { repeat: 'monthly' })).json.event.series.next_starts_at).toBe(tr(2027, 2, 28));
    h.state.clock = tr(2027, 2, 1);
    expect(await cron()).toBe(1);
    const feb = occurrences()[1].id;
    expect((await patch(ali, feb, { starts_at: tr(2027, 2, 28, 19) })).json.event.series.next_starts_at).toBe(tr(2027, 3, 31, 19));
    expect((await patch(ali, feb, { starts_at: tr(2027, 2, 20, 19) })).json.event.series.next_starts_at).toBe(tr(2027, 3, 20, 19));
  });

  it('tek tekrar silinince seri sürer; davetliler ve parola korunur, silinen hesap gelmez', async () => {
    const e = await weekly({ title: 'Silinen', parola: 'gizli' });
    expect((await call('DELETE', `/events/${e.id}`, ali.token)).status).toBe(200);
    expect(await cron()).toBe(0);
    expect((await call('DELETE', '/auth/me', can.token, { password: 'gizli-sifre1' })).status).toBe(200);
    h.state.clock = e.starts_at;
    expect([await cron(), await cron()]).toEqual([1, 0]);
    const [next] = occurrences();
    expect(next).toMatchObject({ title: 'Silinen', series_no: 2, starts_at: e.starts_at + 7 * DAY });
    const got = (await call('GET', `/events/${next.id}`, ali.token)).json.event;
    expect([got.has_parola, got.invitees.map((i: Json) => i.id)]).toEqual([true, [veli.id]]);
    expect(raw().prepare('SELECT * FROM event_series_invitees').all()).toEqual([]);
    expect(raw().prepare('SELECT template FROM event_series').get()).toEqual({ template: null });
  });

  it('bozuk seri kapatmayı ve diğer serileri bozmaz; bir çalışmada en çok 5', async () => {
    const bad = await weekly({ title: 'Bozuk' });
    for (let i = 0; i < 6; i++) await weekly();
    raw().exec("CREATE TRIGGER boz BEFORE INSERT ON events WHEN NEW.title = 'Bozuk' BEGIN SELECT RAISE(ABORT, 'bozuk'); END");
    raw().prepare('UPDATE event_series SET due_at = due_at - 1 WHERE id = ?').run(bad.series.id);
    h.state.clock += 2 * HOUR;
    expect((await call('POST', `/events/${bad.id}/close`, ali.token)).status).toBe(200);
    expect(await cron()).toBe(4);
    h.state.clock += HOUR;
    expect(await cron()).toBe(2);
    expect(occurrences().filter((o) => o.series_id === bad.series.id)).toHaveLength(1);
  });

  it('scheduled işleyicisi çalışır', async () => {
    const e = await weekly();
    // Gerçek saat kullanılır: tekrar geçmişe alınır.
    raw().prepare('UPDATE event_series SET last_at = 1000, due_at = 1000').run();
    await worker.scheduled({} as never, { DB: h.state.env.DB });
    expect(occurrences()).toHaveLength(2);
    expect(occurrences()[1].starts_at).toBeGreaterThan(Date.now());
    expect(occurrences()[0].id).toBe(e.id);
  });
});

describe('GET /events/:id/series', () => {
  it('yalnız kapanmışlar sayılır; sahip ve davetliler görür', async () => {
    const e = await weekly();
    await call('POST', `/events/${e.id}/rsvp`, veli.token, { rsvp: 'going' });
    await call('POST', `/events/${e.id}/rsvp`, can.token, { rsvp: 'notGoing' });
    h.state.clock += 2 * HOUR;
    await call('POST', `/events/${e.id}/close`, ali.token);
    const id2 = occurrences()[1].id;
    await call('POST', `/events/${id2}/rsvp`, veli.token, { rsvp: 'going' });
    const r = await call('GET', `/events/${e.id}/series`, veli.token);
    expect(r.status).toBe(200);
    expect(r.json.series).toMatchObject({ repeat: 'weekly', active: true });
    expect(r.json.events).toEqual([
      { id: id2, title: 'Kahve içelim', starts_at: e.starts_at + 7 * DAY, closed_at: null, came: 0, going: 1 },
      { id: e.id, title: 'Kahve içelim', starts_at: e.starts_at, closed_at: h.state.clock, came: 1, going: 1 },
    ]);
    expect(r.json.people).toMatchObject([
      { id: veli.id, invited: 1, came: 1, missed: 0, declined: 0 },
      { id: can.id, invited: 1, came: 0, missed: 0, declined: 1 },
    ]);
    await call('POST', `/events/${id2}/attendance`, ali.token, { user_id: veli.id, attended: false });
    h.state.clock = e.starts_at + 8 * DAY;
    await call('POST', `/events/${id2}/attendance`, ali.token, { user_id: veli.id, attended: false });
    await call('POST', `/events/${id2}/close`, ali.token);
    expect((await call('GET', `/events/${e.id}/series`, ali.token)).json.people[0]).toMatchObject({ id: veli.id, invited: 2, came: 1, missed: 1 });
    const yabanci = await user('yabanci');
    expect((await call('GET', `/events/${e.id}/series`, yabanci.token)).json.error).toBe('event_not_found');
    const tek = (await createEvent(ali, [])).json.event.id;
    const none = await call('GET', `/events/${tek}/series`, ali.token);
    expect([none.status, none.json.error]).toEqual([404, 'no_series']);
  });
});

describe('profil süsleri', () => {
  const EMPTY = { theme: null, zodiac_style: null, emblem: null };
  const style = (u: User, profile_style: unknown, extra: Json = {}) => call('PATCH', '/auth/me', u.token, { profile_style, ...extra });
  const seen = async (by: User, of: User) => (await call('GET', `/users/${of.id}`, by.token)).json.user.profile_style;

  it('doğrulama, Premium, kısmi değişim ve temizleme', async () => {
    for (const bad of ['x', [], { theme: 'neon' }, { emblem: 5 }]) expect((await style(ali, bad)).json.error).toBe('invalid_profile_style');
    expect((await call('GET', '/auth/me', veli.token)).json.user.profile_style).toEqual(EMPTY);
    const r = await style(veli, { theme: 'okyanus' });
    expect([r.status, r.json.error]).toEqual([403, 'premium_required']);
    expect((await style(veli, EMPTY)).status).toBe(200);
    expect((await style(ali, { theme: 'okyanus', emblem: 'tac' })).json.user.profile_style).toEqual({ theme: 'okyanus', zodiac_style: null, emblem: 'tac' });
    expect((await style(ali, { emblem: null, zodiac_style: 'neon' })).json.user.profile_style).toEqual({ theme: 'okyanus', zodiac_style: 'neon', emblem: null });
    raw().prepare('DELETE FROM entitlements').run();
    expect((await call('GET', '/auth/me', ali.token)).json.user.profile_style.theme).toBe('okyanus');
    expect((await style(ali, { theme: 'kiraz' })).status).toBe(403);
    expect((await style(ali, null)).json.user.profile_style).toEqual(EMPTY);
  });

  it('başkası yalnız kişi şu an Premium ve ayrıntıları açıksa görür', async () => {
    await style(ali, { theme: 'orman' });
    expect(await seen(veli, ali)).toEqual({ ...EMPTY, theme: 'orman' });
    await call('PATCH', '/auth/me', ali.token, { privacy: 'private' });
    expect(await seen(veli, ali)).toBeNull();
    await call('PATCH', '/auth/me', ali.token, { privacy: 'public' });
    premium(ali, h.state.clock);
    expect(await seen(veli, ali)).toBeNull();
    expect(await seen(ali, veli)).toBeNull();
  });
});

describe('GET /me/score-history', () => {
  it('Premium ister; boşken başlangıç', async () => {
    const r = await call('GET', '/me/score-history', veli.token);
    expect([r.status, r.json.error]).toEqual([403, 'premium_required']);
    expect((await call('GET', '/me/score-history', ali.token)).json).toEqual({ start: 100, items: [], months: [], kept_for: [], came_to_me: [] });
  });

  it('son puan /me/stats ile aynı (0 tabanı ve rozet çarpanı dahil); aylar ve kişiler', async () => {
    const ins = raw().prepare("INSERT INTO events (id, owner_id, reason, title, starts_at, created_at, closed_at) VALUES (?, ?, 'kahve', ?, ?, 0, ?)");
    const inv = raw().prepare('INSERT INTO event_invitees (event_id, user_id, rsvp, excuse, attended, created_at) VALUES (?, ?, ?, ?, ?, 0)');
    let n = 0;
    const add = (at: number, owner: User, who: User, rsvp: string, attended: number | null, excuse: string | null = null) => {
      const id = `e${++n}`;
      ins.run(id, owner.id, `Etkinlik ${n}`, at, at);
      inv.run(id, who.id, rsvp, excuse, attended);
    };
    for (let i = 0; i < 5; i++) add(tr(2026, 10, 1 + i), veli, ali, 'going', 0); // 100 → 0 (taban)
    // 1 Kasım 00:30 Türkiye, UTC'de hâlâ Ekim.
    for (let i = 0; i < 11; i++) add(tr(2026, 11, 1, 0, 30) + i, i % 2 ? can : veli, ali, 'going', 1);
    add(tr(2026, 12, 1), veli, ali, 'notGoing', null, 'Hasta');
    add(tr(2026, 12, 2), veli, ali, 'notGoing', null);
    add(tr(2026, 12, 3), veli, ali, 'pending', null);
    add(tr(2026, 12, 4), ali, can, 'going', 1);
    const r = (await call('GET', '/me/score-history', ali.token)).json;
    const { stats } = (await call('GET', '/me/stats', ali.token)).json;
    expect(r.items[0].score).toBe(stats.score);
    expect(r.items).toHaveLength(19);
    expect(r.items[0]).toMatchObject({ title: 'Etkinlik 20', reason: 'kahve', role: 'organizer', outcome: 'organized', delta: 27, owner: null, at: tr(2026, 12, 4) });
    expect(r.items[1]).toMatchObject({ outcome: 'declined_no_excuse', delta: -2, role: 'guest', owner: { id: veli.id } });
    expect(r.items[2]).toMatchObject({ outcome: 'declined_with_excuse', delta: 0 });
    expect(r.items[14]).toMatchObject({ outcome: 'broke', delta: 0, score: 0 });
    expect(r.items.reduce((s: number, i: Json) => s + i.delta, r.start)).toBe(stats.score);
    expect(r.months.map((m: Json) => m.month)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(r.months[0]).toEqual({ month: '2026-10', delta: -100, score: 0 });
    expect(r.months[2].score).toBe(stats.score);
    expect(r.kept_for.map((p: Json) => [p.id, p.count])).toEqual([[veli.id, 6], [can.id, 5]]);
    expect(r.came_to_me.map((p: Json) => [p.id, p.count])).toEqual([[can.id, 1]]);
  });
});
