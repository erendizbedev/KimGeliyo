import { beforeEach, describe, expect, it } from 'vitest';

import { COMMENTS_PER_HOUR, EVENTS_PER_HOUR, MAX_COMMENT, MAX_EXCUSE, MAX_PAROLA, MAX_TITLE, PAROLA_FREE_FAILS, PAROLA_WINDOW_MS } from '../src/events';
import { harness, HOUR, type Json, type User } from './helpers';

const h = harness();
const { call, user, follow, createEvent, notifications } = h;

beforeEach(() => h.reset());

/** fambo test hesabı Premium'dur: aylık sınıra takılmadan çok etkinlik kurar. */
async function setup() {
  const owner = await user('fambo');
  const ali = await user('ali');
  const ayse = await user('ayse');
  const stranger = await user('yabanci');
  await follow(owner, ali);
  await follow(owner, ayse);
  return { owner, ali, ayse, stranger };
}

async function newEvent(owner: User, invitees: User[], extra: Json = {}) {
  const r = await createEvent(owner, invitees, extra);
  expect(r.status).toBe(201);
  return r.json.event as Json;
}

const get = (u: User, id: string) => call('GET', `/events/${id}`, u.token);
const rsvp = (u: User, id: string, body: Json) => call('POST', `/events/${id}/rsvp`, u.token, body);
const attendance = (u: User, id: string, userId: string, attended: boolean | null) =>
  call('POST', `/events/${id}/attendance`, u.token, { user_id: userId, attended });
const close = (u: User, id: string) => call('POST', `/events/${id}/close`, u.token);
const comment = (u: User, id: string, text: string) => call('POST', `/events/${id}/comments`, u.token, { text });
const react = (u: User, id: string, body: Json) => call('POST', `/events/${id}/reactions`, u.token, body);
const invitee = (e: Json, u: User) => (e.invitees as Json[]).find((i) => i.id === u.id)!;

describe('etkinlik oluşturma', () => {
  it('etkinliği kurar ve tam biçimde döner', async () => {
    const { owner, ali, ayse } = await setup();
    const starts = h.state.clock + 2 * HOUR;
    const r = await createEvent(owner, [ali, ayse, ali], {
      title: '  Kahve  ',
      starts_at: new Date(starts).toISOString(),
      location: { name: ' Kafe ', address: ' Moda ' },
      details: ' detay ',
      notes: ' not ',
    });
    expect(r.status).toBe(201);
    const e = r.json.event;
    expect(e).toMatchObject({
      reason: 'kahve',
      title: 'Kahve',
      starts_at: starts,
      location: { name: 'Kafe', address: 'Moda' },
      details: 'detay',
      notes: 'not',
      created_at: h.state.clock,
      closed_at: null,
      needs_closing: false,
      invite_card_id: null,
      helper_organizer_id: null,
      invite_code: null,
      invite_url: null,
      guests: [],
      guest_counts: { going: 0, not_going: 0 },
      my_role: 'owner',
      counts: { going: 0, not_going: 0, pending: 2 },
      reactions: { heart: { count: 0, mine: false, users: [] }, like: { count: 0, mine: false, users: [] }, eyes: { count: 0, mine: false, users: [] } },
      comments: [],
      permissions: { can_rsvp: false, can_mark_attendance: false, can_close: false, can_delete: true, can_comment: false, can_support: true, can_react_to_comments: false },
    });
    expect(e.owner).toMatchObject({ id: owner.id, username: 'fambo', full_name: 'Kişi fambo' });
    expect(e.invitees.map((i: Json) => i.id)).toEqual([ali.id, ayse.id]);
    expect(invitee(e, ali)).toMatchObject({ username: 'ali', rsvp: 'pending', excuse: null, attended: null, responded_at: null, follow_status: 'following', follows_me: false });

    const seen = await get(ali, e.id);
    expect(seen.status).toBe(200);
    expect(seen.json.event).toMatchObject({ id: e.id, my_role: 'invitee', permissions: { can_rsvp: true, can_delete: false, can_support: false } });
  });

  it('başlık boşsa sebebin adı, konum boşsa null; zaman unix ms de olabilir', async () => {
    const { owner, ali } = await setup();
    const e = await newEvent(owner, [ali], { reason: 'hali-saha', title: '   ', location: { name: ' ', address: '' } });
    expect(e.title).toBe('Halı saha');
    expect(e.location).toBeNull();
    expect(e.starts_at).toBe(h.state.clock + HOUR);
  });

  it('doğrulama hataları uygulamadaki sırayla', async () => {
    const { owner, ali } = await setup();
    const t = h.state.clock;
    expect((await createEvent(owner, [ali], { reason: 'yok' })).json.error).toBe('invalid_reason');
    const gecersiz = (await createEvent(owner, [ali], { reason: 'yemek' })).json;
    expect(gecersiz.error).toBe('invalid_reason');
    expect(gecersiz.reasons).toContain('hali-saha');
    expect((await createEvent(owner, [ali], { reason: undefined })).json.error).toBe('invalid_reason');
    expect((await createEvent(owner, [ali], { starts_at: 'dün' })).json.error).toBe('invalid_starts_at');
    expect((await createEvent(owner, [ali], { starts_at: null })).json.error).toBe('invalid_starts_at');
    expect((await createEvent(owner, [ali], { starts_at: t - 61_000 })).json.error).toBe('starts_at_in_past');
    expect((await createEvent(owner, [ali], { starts_at: t - 59_000 })).status).toBe(201);
    expect((await createEvent(owner, [], {})).json.event.invitees).toEqual([]);
    expect((await createEvent(owner, [ali], { invitee_ids: 'x' })).json.error).toBe('invalid_invitees');
    expect((await createEvent(owner, [ali], { title: 'a'.repeat(MAX_TITLE + 1) })).json.error).toBe('title_too_long');
    expect((await createEvent(owner, [ali], { title: 'a'.repeat(MAX_TITLE) })).status).toBe(201);
    expect((await createEvent(owner, [ali], { details: 'a'.repeat(2001) })).json.error).toBe('details_too_long');
    expect((await createEvent(owner, [ali], { notes: 'a'.repeat(2001) })).json.error).toBe('notes_too_long');
    expect((await createEvent(owner, [ali], { location: { name: 'a'.repeat(201), address: '' } })).json.error).toBe('location_too_long');
    const r = await createEvent(owner, [ali], { reason: 'yok' });
    expect(r.status).toBe(400);
  });

  it('yalnızca takip edilen (kabul edilmiş) kişiler davet edilir', async () => {
    const { owner, ali, stranger } = await setup();
    const fan = await user('hayran');
    await follow(fan, owner); // hayran sahibi takip ediyor ama sahip onu takip etmiyor
    const pending = await user('bekleyen', 'private');
    await call('POST', `/users/${pending.id}/follow`, owner.token); // istek kabul edilmedi (gizli hesap)
    for (const ids of [[stranger.id], [fan.id], [pending.id], [ali.id, stranger.id], [owner.id], ['bozuk'], [42]]) {
      const r = await createEvent(owner, [], { invitee_ids: ids });
      expect(r.status).toBe(400);
      expect(r.json.error).toBe('invalid_invitees');
    }
    expect((await createEvent(owner, [], { invitee_ids: [ali.id.toUpperCase()] })).status).toBe(201);
  });

  it('oturum yoksa 401', async () => {
    expect((await call('POST', '/events', undefined, {})).status).toBe(401);
    expect((await call('GET', '/events')).json.error).toBe('not_signed_in');
  });

  it(`saatte en çok ${EVENTS_PER_HOUR} etkinlik`, async () => {
    const { owner, ali } = await setup();
    for (let i = 0; i < EVENTS_PER_HOUR; i++) expect((await createEvent(owner, [ali])).status).toBe(201);
    const r = await createEvent(owner, [ali]);
    expect(r.status).toBe(429);
    expect(r.json.error).toBe('too_many_attempts');
    expect(r.headers.get('Retry-After')).toBeTruthy();
    h.state.clock += HOUR;
    expect((await createEvent(owner, [ali])).status).toBe(201);
  });
});

describe('görünürlük ve liste', () => {
  it('yalnızca sahip ve davetliler görür; diğerlerine 404', async () => {
    const { owner, ali, ayse, stranger } = await setup();
    const e = await newEvent(owner, [ali]);
    expect((await get(ayse, e.id)).status).toBe(404);
    const r = await get(stranger, e.id);
    expect(r.status).toBe(404);
    expect(r.json.error).toBe('event_not_found');
    expect((await get(owner, 'bozuk-kimlik')).status).toBe(404);
    expect((await get(owner, crypto.randomUUID())).status).toBe(404);
    expect((await get(owner, e.id.toUpperCase())).status).toBe(200);
    for (const [m, p, b] of [
      ['DELETE', `/events/${e.id}`, undefined],
      ['POST', `/events/${e.id}/rsvp`, { rsvp: 'going' }],
      ['POST', `/events/${e.id}/attendance`, { user_id: ali.id, attended: true }],
      ['POST', `/events/${e.id}/close`, undefined],
      ['POST', `/events/${e.id}/comments`, { text: 'merhaba' }],
      ['POST', `/events/${e.id}/reactions`, { kind: 'like' }],
      ['DELETE', `/events/${e.id}/comments/${crypto.randomUUID()}`, undefined],
    ] as const) {
      const x = await call(m, p, stranger.token, b);
      expect(x.status).toBe(404);
      expect(x.json.error).toBe('event_not_found');
    }
    expect((await call('GET', '/events', stranger.token)).json.events).toEqual([]);
  });

  it('liste: düzenlediklerim ve davet edildiklerim, saate göre; scope ile süzülür', async () => {
    const { owner, ali, ayse } = await setup();
    await follow(ali, ayse);
    const later = await newEvent(owner, [ali], { title: 'sonra', starts_at: h.state.clock + 5 * HOUR });
    const sooner = await newEvent(owner, [ayse], { title: 'önce', starts_at: h.state.clock + 2 * HOUR });
    const alis = await newEvent(ali, [ayse], { title: 'alinin', starts_at: h.state.clock + 3 * HOUR });
    const titles = async (u: User, scope?: string) => {
      const r = await call('GET', `/events${scope ? `?scope=${scope}` : ''}`, u.token);
      expect(r.status).toBe(200);
      return (r.json.events as Json[]).map((e) => e.title);
    };
    expect(await titles(owner)).toEqual(['önce', 'sonra']);
    expect(await titles(ali)).toEqual(['alinin', 'sonra']);
    expect(await titles(ayse)).toEqual(['önce', 'alinin']);
    h.state.clock += 4 * HOUR;
    expect(await titles(ayse, 'upcoming')).toEqual([]);
    expect(await titles(ayse, 'past')).toEqual(['önce', 'alinin']);
    expect(await titles(owner, 'upcoming')).toEqual(['sonra']);
    expect(await titles(owner, 'past')).toEqual(['önce']);
    expect(await titles(owner, 'all')).toEqual(['önce', 'sonra']);
    expect((await call('GET', '/events?scope=yarin', owner.token)).json.error).toBe('invalid_scope');
    const list = (await call('GET', '/events', ayse.token)).json.events as Json[];
    expect(list.find((e) => e.id === alis.id)).toMatchObject({ my_role: 'invitee', needs_closing: true });
    expect(later.id).toBeTruthy();
    expect(sooner.id).toBeTruthy();
  });
});

describe('silme', () => {
  it('yalnızca sahip siler; davetlilere iptal bildirimi gider', async () => {
    const { owner, ali, ayse } = await setup();
    const e = await newEvent(owner, [ali, ayse], { title: 'İptal olacak' });
    const r = await call('DELETE', `/events/${e.id}`, ali.token);
    expect(r.status).toBe(403);
    expect(r.json.error).toBe('not_owner');
    expect((await call('DELETE', `/events/${e.id}`, owner.token)).json).toEqual({ ok: true });
    expect((await get(owner, e.id)).status).toBe(404);
    expect((await get(ali, e.id)).status).toBe(404);
    const n = (await notifications(ali)).notifications;
    expect(n[0]).toMatchObject({ type: 'event_cancelled', read: false, event: { id: null, title: 'İptal olacak' }, user: { id: owner.id } });
    // Davet bildirimi kalır, etkinliği artık yok.
    expect(n[1]).toMatchObject({ type: 'event_invite', event: null, user: { id: owner.id } });
    expect((await notifications(ayse)).notifications[0].type).toBe('event_cancelled');
    expect((await notifications(owner)).notifications.filter((x) => x.type === 'event_cancelled')).toEqual([]);
  });

  it('kapanmış etkinlik silinince iptal bildirimi gitmez', async () => {
    const { owner, ali } = await setup();
    const e = await newEvent(owner, [ali]);
    h.state.clock += 2 * HOUR;
    expect((await close(owner, e.id)).status).toBe(200);
    expect((await call('DELETE', `/events/${e.id}`, owner.token)).status).toBe(200);
    expect((await notifications(ali)).notifications.map((x) => x.type)).not.toContain('event_cancelled');
  });
});

describe('yanıt (RSVP)', () => {
  it('davetli kendisi yanıtlar; sahibe bildirim gider', async () => {
    const { owner, ali, ayse } = await setup();
    const e = await newEvent(owner, [ali, ayse]);
    const r = await rsvp(ali, e.id, { rsvp: 'going', excuse: 'yok sayılır' });
    expect(r.status).toBe(200);
    expect(invitee(r.json.event, ali)).toMatchObject({ rsvp: 'going', excuse: null, attended: null, responded_at: h.state.clock });
    expect(r.json.event.counts).toEqual({ going: 1, not_going: 0, pending: 1 });
    expect(r.json.event.permissions.can_support).toBe(true);
    // Aynı yanıt tekrar bildirim üretmez.
    expect((await rsvp(ali, e.id, { rsvp: 'going' })).status).toBe(200);
    const n = (await notifications(owner)).notifications.filter((x) => x.type === 'event_rsvp');
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({ user: { id: ali.id }, event: { id: e.id, title: 'Kahve içelim' }, rsvp: 'going' });
    expect((await rsvp(ali, e.id, { rsvp: 'notGoing' })).status).toBe(200);
    const n2 = (await notifications(owner)).notifications.filter((x) => x.type === 'event_rsvp');
    expect(n2[0].rsvp).toBe('notGoing');
  });

  it('mazeret yalnızca sahibe ve yazana görünür; en çok 200 karakter', async () => {
    const { owner, ali, ayse } = await setup();
    const e = await newEvent(owner, [ali, ayse]);
    expect((await rsvp(ali, e.id, { rsvp: 'notGoing', excuse: 'a'.repeat(MAX_EXCUSE + 1) })).json.error).toBe('excuse_too_long');
    expect((await rsvp(ali, e.id, { rsvp: 'notGoing', excuse: 5 })).json.error).toBe('invalid_excuse');
    const r = await rsvp(ali, e.id, { rsvp: 'notGoing', excuse: '  Hastayım  ' });
    expect(invitee(r.json.event, ali)).toMatchObject({ rsvp: 'notGoing', excuse: 'Hastayım' });
    expect(invitee((await get(owner, e.id)).json.event, ali).excuse).toBe('Hastayım');
    expect(invitee((await get(ayse, e.id)).json.event, ali)).toMatchObject({ rsvp: 'notGoing', excuse: null });
    // Mazeretsiz "katılamıyorum": mazeret silinir.
    const r2 = await rsvp(ali, e.id, { rsvp: 'notGoing', excuse: '   ' });
    expect(invitee(r2.json.event, ali).excuse).toBeNull();
  });

  it('geçersiz yanıt, sahip ya da davetli olmayan reddedilir', async () => {
    const { owner, ali } = await setup();
    const e = await newEvent(owner, [ali]);
    for (const v of ['pending', 'maybe', undefined, true]) expect((await rsvp(ali, e.id, { rsvp: v })).json.error).toBe('invalid_rsvp');
    const r = await rsvp(owner, e.id, { rsvp: 'going' });
    expect(r.status).toBe(403);
    expect(r.json.error).toBe('not_invited');
  });

  it('saat geçse de kapanmadıkça yanıt değişir; "gelmiyorum" yoklamayı siler', async () => {
    const { owner, ali } = await setup();
    const e = await newEvent(owner, [ali]);
    await rsvp(ali, e.id, { rsvp: 'going' });
    h.state.clock += 2 * HOUR;
    expect(invitee((await attendance(owner, e.id, ali.id, false)).json.event, ali).attended).toBe(false);
    const r = await rsvp(ali, e.id, { rsvp: 'notGoing' });
    expect(r.status).toBe(200);
    expect(invitee(r.json.event, ali)).toMatchObject({ rsvp: 'notGoing', attended: null });
  });
});

describe('yoklama ve kapanış', () => {
  it('yoklama: yalnızca sahip, saat gelince, "katılıyorum" diyenler için', async () => {
    const { owner, ali, ayse } = await setup();
    const e = await newEvent(owner, [ali, ayse]);
    await rsvp(ali, e.id, { rsvp: 'going' });
    let r = await attendance(owner, e.id, ali.id, true);
    expect(r.status).toBe(409);
    expect(r.json.error).toBe('not_started');
    h.state.clock += HOUR;
    expect((await get(owner, e.id)).json.event).toMatchObject({ needs_closing: true, permissions: { can_close: true, can_mark_attendance: true } });
    r = await attendance(ali, e.id, ali.id, true);
    expect(r.status).toBe(403);
    expect(r.json.error).toBe('not_owner');
    r = await attendance(owner, e.id, ayse.id, true);
    expect(r.status).toBe(409);
    expect(r.json.error).toBe('not_going');
    expect((await attendance(owner, e.id, owner.id, true)).json.error).toBe('invalid_invitee');
    expect((await attendance(owner, e.id, 'bozuk', true)).json.error).toBe('invalid_invitee');
    expect((await call('POST', `/events/${e.id}/attendance`, owner.token, { user_id: ali.id, attended: 'evet' })).json.error).toBe('invalid_attended');
    expect((await call('POST', `/events/${e.id}/attendance`, owner.token, { user_id: ali.id })).json.error).toBe('invalid_attended');
    r = await attendance(owner, e.id, ali.id, false);
    expect(invitee(r.json.event, ali).attended).toBe(false);
    r = await attendance(owner, e.id, ali.id, null);
    expect(invitee(r.json.event, ali).attended).toBeNull();
  });

  it('kapanış: işaretsiz "katılıyorum" geldi sayılır, sonra her şey donar', async () => {
    const { owner, ali, ayse } = await setup();
    const veli = await user('veli');
    const zeynep = await user('zeynep');
    await follow(owner, veli);
    await follow(owner, zeynep);
    const e = await newEvent(owner, [ali, ayse, veli, zeynep]);
    await rsvp(ali, e.id, { rsvp: 'going' });
    await rsvp(ayse, e.id, { rsvp: 'going' });
    await rsvp(veli, e.id, { rsvp: 'notGoing' });
    let r = await close(owner, e.id);
    expect(r.status).toBe(409);
    expect(r.json.error).toBe('not_started');
    h.state.clock += 2 * HOUR;
    await attendance(owner, e.id, ayse.id, false);
    expect((await close(ali, e.id)).json.error).toBe('not_owner');
    r = await close(owner, e.id);
    expect(r.status).toBe(200);
    const ev = r.json.event;
    expect(ev.closed_at).toBe(h.state.clock);
    expect(ev.needs_closing).toBe(false);
    expect(invitee(ev, ali).attended).toBe(true);
    expect(invitee(ev, ayse).attended).toBe(false);
    expect(invitee(ev, veli)).toMatchObject({ rsvp: 'notGoing', attended: null });
    expect(invitee(ev, zeynep)).toMatchObject({ rsvp: 'pending', attended: null });
    expect(ev.permissions).toMatchObject({ can_close: false, can_mark_attendance: false, can_comment: true, can_react_to_comments: true });

    expect((await close(owner, e.id)).json.error).toBe('event_closed');
    expect((await rsvp(zeynep, e.id, { rsvp: 'going' })).json.error).toBe('event_closed');
    expect((await rsvp(zeynep, e.id, { rsvp: 'going' })).status).toBe(409);
    expect((await attendance(owner, e.id, ali.id, false)).json.error).toBe('event_closed');

    // Kapanış bildirimi yalnızca gelenlere.
    const closedFor = async (u: User) => (await notifications(u)).notifications.filter((x) => x.type === 'event_closed');
    expect(await closedFor(ali)).toHaveLength(1);
    expect((await closedFor(ali))[0]).toMatchObject({ event: { id: e.id }, user: { id: owner.id } });
    expect(await closedFor(ayse)).toHaveLength(0);
    expect(await closedFor(veli)).toHaveLength(0);
    expect(await closedFor(zeynep)).toHaveLength(0);
  });
});

describe('kapanış bütünlüğü', () => {
  it('yoklama yazılamazsa etkinlik de kapanmaz (tek işlem)', async () => {
    const { owner, ali } = await setup();
    const e = await newEvent(owner, [ali]);
    await rsvp(ali, e.id, { rsvp: 'going' });
    h.state.clock += 2 * HOUR;
    h.state.env.raw.exec(
      "CREATE TRIGGER yoklama_hatasi BEFORE UPDATE OF attended ON event_invitees BEGIN SELECT RAISE(ABORT, 'yoklama yazılamadı'); END",
    );
    expect((await close(owner, e.id)).status).toBe(500);
    h.state.env.raw.exec('DROP TRIGGER yoklama_hatasi');
    const ev = (await get(owner, e.id)).json.event;
    expect(ev.closed_at).toBeNull();
    expect(invitee(ev, ali)).toMatchObject({ rsvp: 'going', attended: null });
    // Tekrar denenince kapanır ve "katılıyorum" diyen geldi sayılır.
    const r = await close(owner, e.id);
    expect(r.status).toBe(200);
    expect(invitee(r.json.event, ali).attended).toBe(true);
  });
});

describe('yorumlar', () => {
  async function closedEvent() {
    const s = await setup();
    const veli = await user('veli');
    await follow(s.owner, veli);
    const e = await newEvent(s.owner, [s.ali, s.ayse, veli]);
    await rsvp(s.ali, e.id, { rsvp: 'going' });
    await rsvp(s.ayse, e.id, { rsvp: 'going' });
    await rsvp(veli, e.id, { rsvp: 'notGoing' });
    return { ...s, veli, e };
  }

  it('yalnızca kapanmış etkinlikte ve katılanlarca', async () => {
    const { owner, ali, ayse, veli, e } = await closedEvent();
    let r = await comment(ali, e.id, 'Harikaydı');
    expect(r.status).toBe(409);
    expect(r.json.error).toBe('event_not_closed');
    h.state.clock += 2 * HOUR;
    await attendance(owner, e.id, ayse.id, false);
    await close(owner, e.id);
    r = await comment(ayse, e.id, 'Gelemedim');
    expect(r.status).toBe(403);
    expect(r.json.error).toBe('not_participant');
    expect((await comment(veli, e.id, 'Ben de')).json.error).toBe('not_participant');
    expect((await comment(ali, e.id, '   ')).json.error).toBe('empty_comment');
    expect((await comment(ali, e.id, 'a'.repeat(MAX_COMMENT + 1))).json.error).toBe('comment_too_long');
    r = await comment(ali, e.id, '  Harikaydı  ');
    expect(r.status).toBe(201);
    expect(r.json.event.comments).toHaveLength(1);
    expect(r.json.event.comments[0]).toMatchObject({ text: 'Harikaydı', created_at: h.state.clock, author: { id: ali.id }, can_delete: true, reactions: { like: { count: 0, mine: false, users: [] } } });
    r = await comment(owner, e.id, 'Teşekkürler');
    expect(r.status).toBe(201);
    expect(r.json.event.comments.map((x: Json) => x.text)).toEqual(['Harikaydı', 'Teşekkürler']);
    // Gelmeyen davetli yorumları görür ama silemez.
    const seen = (await get(ayse, e.id)).json.event;
    expect(seen.comments).toHaveLength(2);
    expect(seen.comments.map((x: Json) => x.can_delete)).toEqual([false, false]);
    expect(seen.permissions.can_comment).toBe(false);
  });

  it('yorum bildirimi sahibe ve diğer katılanlara gider, yazana gitmez', async () => {
    const { owner, ali, ayse, veli, e } = await closedEvent();
    h.state.clock += 2 * HOUR;
    await close(owner, e.id);
    await comment(ali, e.id, 'Selam');
    const of = async (u: User) => (await notifications(u)).notifications.filter((x) => x.type === 'event_comment');
    expect(await of(owner)).toHaveLength(1);
    expect((await of(owner))[0]).toMatchObject({ user: { id: ali.id }, event: { id: e.id, title: 'Kahve içelim' } });
    expect(await of(ayse)).toHaveLength(1);
    expect(await of(ali)).toHaveLength(0);
    expect(await of(veli)).toHaveLength(0);
    await comment(owner, e.id, 'Sahipten');
    expect(await of(owner)).toHaveLength(1);
    expect(await of(ali)).toHaveLength(1);
    expect(await of(ayse)).toHaveLength(2);
  });

  it('yorumu yazan ya da sahip siler', async () => {
    const { owner, ali, ayse, e } = await closedEvent();
    h.state.clock += 2 * HOUR;
    await close(owner, e.id);
    const c1 = (await comment(ali, e.id, 'bir')).json.event.comments[0].id;
    const c2 = (await comment(ayse, e.id, 'iki')).json.event.comments[1].id;
    let r = await call('DELETE', `/events/${e.id}/comments/${c1}`, ayse.token);
    expect(r.status).toBe(403);
    expect(r.json.error).toBe('cannot_delete_comment');
    r = await call('DELETE', `/events/${e.id}/comments/${c1}`, ali.token);
    expect(r.status).toBe(200);
    expect(r.json.event.comments.map((x: Json) => x.id)).toEqual([c2]);
    r = await call('DELETE', `/events/${e.id}/comments/${c2}`, owner.token);
    expect(r.json.event.comments).toEqual([]);
    r = await call('DELETE', `/events/${e.id}/comments/${c2}`, owner.token);
    expect(r.status).toBe(404);
    expect(r.json.error).toBe('comment_not_found');
    expect((await call('DELETE', `/events/${e.id}/comments/bozuk`, owner.token)).json.error).toBe('comment_not_found');
  });

  it(`saatte en çok ${COMMENTS_PER_HOUR} yorum`, async () => {
    const { owner, ali, e } = await closedEvent();
    h.state.clock += 2 * HOUR;
    await close(owner, e.id);
    for (let i = 0; i < COMMENTS_PER_HOUR; i++) expect((await comment(ali, e.id, `y${i}`)).status).toBe(201);
    const r = await comment(ali, e.id, 'fazla');
    expect(r.status).toBe(429);
    expect(r.json.error).toBe('too_many_attempts');
  });
});

describe('tepkiler', () => {
  it('etkinliğe destek: sahip ve "katılıyorum" diyenler, kapanmadan önce de; tek seferlik', async () => {
    const { owner, ali, ayse } = await setup();
    const e = await newEvent(owner, [ali, ayse]);
    let r = await react(ali, e.id, { kind: 'like' });
    expect(r.status).toBe(403);
    expect(r.json.error).toBe('not_participant');
    await rsvp(ali, e.id, { rsvp: 'going' });
    r = await react(ali, e.id, { kind: 'like' });
    expect(r.status).toBe(200);
    expect(r.json.event.reactions).toEqual({
      heart: { count: 0, mine: false, users: [] },
      like: { count: 1, mine: true, users: [] },
      eyes: { count: 0, mine: false, users: [] },
    });
    r = await react(owner, e.id, { kind: 'like' });
    expect(r.json.event.reactions.like).toMatchObject({ count: 2, mine: true });
    // Sahibi tepki verenleri görür; başkası görmez.
    expect(r.json.event.reactions.like.users.map((u: Json) => u.id)).toEqual([ali.id, owner.id]);
    expect(r.json.event.reactions.like.users[0]).toMatchObject({ id: ali.id, full_name: 'Kişi ali' });
    expect((await get(ali, e.id)).json.event.reactions.like.users).toEqual([]);
    // Tepki tek seferlik: ikinci tepki ya da değiştirme 409 already_reacted, sayılar değişmez.
    r = await react(owner, e.id, { kind: 'heart' });
    expect(r.status).toBe(409);
    expect(r.json.error).toBe('already_reacted');
    r = await react(owner, e.id, { kind: 'like' });
    expect(r.json.error).toBe('already_reacted');
    expect((await get(owner, e.id)).json.event.reactions.like).toMatchObject({ count: 2, mine: true });
    await rsvp(ayse, e.id, { rsvp: 'going' });
    r = await react(ayse, e.id, { kind: 'eyes' });
    expect(r.status).toBe(200);
    expect(r.json.event.reactions.eyes).toEqual({ count: 1, mine: true, users: [] });
    // Sahibine bildirim: kalp / beğeni / göz attı; kendi tepkisi bildirim üretmez.
    const notes = (await call('GET', '/me/notifications', owner.token)).json.notifications;
    expect(notes.filter((n: Json) => n.type === 'event_reaction').map((n: Json) => n.text)).toEqual(['Kişi ayse göz attı 👀', 'Kişi ali beğendi 👍']);
    expect(notes[0]).toMatchObject({ type: 'event_reaction', reaction: 'eyes', user: { id: ayse.id }, event: { id: e.id } });
    expect((await react(ali, e.id, { kind: 'clap' })).json.error).toBe('invalid_reaction');
    expect((await react(ali, e.id, {})).json.error).toBe('invalid_reaction');
    // Gelmedi işaretlenen destek veremez.
    h.state.clock += 2 * HOUR;
    await attendance(owner, e.id, ali.id, false);
    expect((await react(ali, e.id, { kind: 'heart' })).json.error).toBe('not_participant');
    expect((await get(ali, e.id)).json.event.permissions.can_support).toBe(false);
  });

  it('yoruma tepki: kapanmış etkinlikte, katılanlar', async () => {
    const { owner, ali, ayse } = await setup();
    const e = await newEvent(owner, [ali, ayse]);
    await rsvp(ali, e.id, { rsvp: 'going' });
    await rsvp(ayse, e.id, { rsvp: 'going' });
    let r = await react(ali, e.id, { kind: 'like', comment_id: crypto.randomUUID() });
    expect(r.status).toBe(409);
    expect(r.json.error).toBe('event_not_closed');
    h.state.clock += 2 * HOUR;
    await attendance(owner, e.id, ayse.id, false);
    await close(owner, e.id);
    const cid = (await comment(owner, e.id, 'Güzeldi')).json.event.comments[0].id;
    expect((await react(ayse, e.id, { kind: 'like', comment_id: cid })).json.error).toBe('not_participant');
    expect((await react(ali, e.id, { kind: 'like', comment_id: crypto.randomUUID() })).json.error).toBe('comment_not_found');
    r = await react(ali, e.id, { kind: 'heart', comment_id: cid });
    expect(r.json.event.comments[0].reactions).toEqual({
      heart: { count: 1, mine: true, users: [] },
      like: { count: 0, mine: false, users: [] },
      eyes: { count: 0, mine: false, users: [] },
    });
    expect(r.json.event.reactions.heart.count).toBe(0);
    r = await react(owner, e.id, { kind: 'heart', comment_id: cid });
    expect(r.json.event.comments[0].reactions.heart).toEqual({ count: 2, mine: true, users: [] });
    r = await react(ali, e.id, { kind: 'like', comment_id: cid });
    expect(r.status).toBe(409);
    expect(r.json.error).toBe('already_reacted');
    // Yorum silinince tepkileri de gider.
    await call('DELETE', `/events/${e.id}/comments/${cid}`, owner.token);
    expect(h.state.env.raw.prepare('SELECT COUNT(*) AS n FROM reactions WHERE comment_id IS NOT NULL').get()).toEqual({ n: 0 });
  });
});

describe('Premium ve aylık hak', () => {
  it('ücretsiz kullanıcı ayda 2 etkinlik kurar; silmek hakkı geri vermez', async () => {
    const owner = await user('ucretsiz');
    const ali = await user('ali');
    await follow(owner, ali);
    const e1 = await newEvent(owner, [ali]);
    await newEvent(owner, [ali]);
    let r = await createEvent(owner, [ali]);
    expect(r.status).toBe(403);
    expect(r.json.error).toBe('monthly_limit_reached');
    expect(r.json.resets_at).toBe(Date.UTC(2026, 11, 31, 21)); // 1 Ocak 00:00 Türkiye saati
    await call('DELETE', `/events/${e1.id}`, owner.token);
    expect((await createEvent(owner, [ali])).json.error).toBe('monthly_limit_reached');
    const ent = (await call('GET', '/me/entitlement', owner.token)).json;
    expect(ent).toEqual({ premium: false, source: 'none', monthly_limit: 2, used_this_month: 2, period: '2026-12', resets_at: Date.UTC(2026, 11, 31, 21) });
  });

  it('ay sınırı Türkiye saatine göre', async () => {
    const owner = await user('ucretsiz');
    const ali = await user('ali');
    await follow(owner, ali);
    h.state.clock = Date.UTC(2026, 11, 31, 20, 59); // 31 Aralık 23:59 TR
    await newEvent(owner, [ali]);
    await newEvent(owner, [ali]);
    expect((await createEvent(owner, [ali])).json.error).toBe('monthly_limit_reached');
    h.state.clock = Date.UTC(2026, 11, 31, 21, 0); // 1 Ocak 00:00 TR (UTC'de hâlâ 31 Aralık)
    expect((await call('GET', '/me/entitlement', owner.token)).json).toMatchObject({ period: '2027-01', used_this_month: 0 });
    expect((await createEvent(owner, [ali])).status).toBe(201);
    expect((await call('GET', '/me/entitlement', owner.token)).json).toMatchObject({ used_this_month: 1, resets_at: Date.UTC(2027, 0, 31, 21) });
  });

  it('test hesapları (fambo, fatih; büyük/küçük harf fark etmez) sınırsız Premium', async () => {
    const fatih = await user('fatih');
    const ali = await user('ali');
    await follow(fatih, ali);
    for (let i = 0; i < 4; i++) expect((await createEvent(fatih, [ali])).status).toBe(201);
    expect((await call('GET', '/me/entitlement', fatih.token)).json).toEqual({
      premium: true,
      source: 'test',
      monthly_limit: null,
      used_this_month: 4,
      period: '2026-12',
      resets_at: Date.UTC(2026, 11, 31, 21),
    });
    // Saklanan ad büyük harfli olsa da (eski kayıt) Premium sayılır.
    h.state.env.raw.prepare("UPDATE users SET username = 'FaMbO' WHERE id = ?").run(fatih.id);
    expect((await call('GET', '/me/entitlement', fatih.token)).json).toMatchObject({ premium: true, source: 'test' });
  });

  it('mağaza hakkı: süresi geçmemiş entitlements satırı Premium yapar', async () => {
    const u = await user('magaza');
    h.state.env.raw.prepare("INSERT INTO entitlements (user_id, plan, expires_at, created_at) VALUES (?, 'monthly', ?, 0)").run(u.id, h.state.clock + HOUR);
    expect((await call('GET', '/me/entitlement', u.token)).json).toMatchObject({ premium: true, source: 'store', monthly_limit: null });
    h.state.clock += 2 * HOUR;
    expect((await call('GET', '/me/entitlement', u.token)).json).toMatchObject({ premium: false, source: 'none', monthly_limit: 2 });
    h.state.env.raw.prepare("INSERT INTO entitlements (user_id, plan, expires_at, created_at) VALUES (?, 'yearly', NULL, 0)").run(u.id);
    expect((await call('GET', '/me/entitlement', u.token)).json).toMatchObject({ premium: true, source: 'store' });
  });

  it('kilitli sebep ve davet kartı Premium ister', async () => {
    const free = await user('ucretsiz');
    const prem = await user('fambo');
    const ali = await user('ali');
    await follow(free, ali);
    await follow(prem, ali);
    let r = await createEvent(free, [ali], { reason: 'yastik-partisi' });
    expect(r.status).toBe(403);
    expect(r.json.error).toBe('premium_required');
    r = await createEvent(free, [ali], { reason: 'dugun', invite_card_id: 'dugun-fildisi' });
    expect(r.json.error).toBe('premium_required');
    // Reddedilen denemeler hakkı tüketmez.
    expect((await call('GET', '/me/entitlement', free.token)).json.used_this_month).toBe(0);
    expect((await createEvent(free, [ali], { reason: 'dugun', invite_card_id: null })).json.event.invite_card_id).toBeNull();

    for (const [reason, kart] of [['kahvalti', 'kahvalti-cay'], ['hali-saha', 'hali-saha-isik'], ['sinema', 'sinema-perde'], ['kahve', 'kahve-fincan'], ['konser', 'konser-sahne'], ['kamp', 'kamp-yildiz'], ['oyun-gecesi', 'oyun-zar']]) {
      r = await createEvent(prem, [ali], { reason, invite_card_id: kart });
      expect(r.status).toBe(201);
      expect(r.json.event.invite_card_id).toBe(kart);
    }
    r = await createEvent(prem, [ali], { reason: 'dugun', invite_card_id: 'nisan-sampanya' });
    expect(r.status).toBe(400);
    expect(r.json.error).toBe('invalid_invite_card');
    expect((await createEvent(prem, [ali], { reason: 'dugun', invite_card_id: 'uydurma' })).json.error).toBe('invalid_invite_card');
    expect((await createEvent(prem, [ali], { reason: 'dugun', invite_card_id: 7 })).json.error).toBe('invalid_invite_card');
    r = await createEvent(prem, [ali], { reason: 'yastik-partisi', invite_card_id: 'yastik-pamuk', title: '' });
    expect(r.status).toBe(201);
    expect(r.json.event).toMatchObject({ reason: 'yastik-partisi', title: 'Yastık partisi', invite_card_id: 'yastik-pamuk' });
  });
});

describe('etkinlik bildirimleri', () => {
  it('davet bildirimi ve tek bildirimi okundu işaretleme', async () => {
    const { owner, ali, ayse } = await setup();
    const e = await newEvent(owner, [ali, ayse], { title: 'Akşam' });
    const list = await notifications(ali);
    expect(list.unread).toBe(1); // davet (herkese açık hesapta takip isteği oluşmaz)
    expect(list.notifications[0]).toMatchObject({ type: 'event_invite', read: false, user: { id: owner.id, username: 'fambo' }, event: { id: e.id, title: 'Akşam' }, rsvp: null });
    const nid = list.notifications[0].id;
    expect((await call('POST', `/me/notifications/${nid}/read`, ayse.token)).status).toBe(404);
    expect((await call('POST', `/me/notifications/bozuk/read`, ali.token)).json.error).toBe('notification_not_found');
    expect((await call('POST', `/me/notifications/${nid}/read`, ali.token)).json).toEqual({ ok: true });
    expect((await call('POST', `/me/notifications/${nid}/read`, ali.token)).status).toBe(200);
    const after = await notifications(ali);
    expect(after.unread).toBe(0);
    expect(after.notifications[0].read).toBe(true);
    expect((await notifications(ayse)).unread).toBe(1);
    // Takip bildirimlerinde etkinlik yok (gizli hesap: istek + kabul bildirimi oluşur).
    const gizli = await user('gizli', 'private');
    await follow(owner, gizli);
    const follows = (await notifications(owner)).notifications.filter((x) => x.type === 'follow_accepted');
    expect(follows[0]).toMatchObject({ event: null, rsvp: null });
  });
});

describe('etkinlik parolası', () => {
  const parola = (u: User, id: string, body: Json) => call('POST', `/events/${id}/parola`, u.token, body);

  it('parola kırpılıp karması saklanır; dışarıya yalnızca has_parola döner', async () => {
    const { owner, ali } = await setup();
    const e = await newEvent(owner, [ali], { parola: '  gizli1  ' });
    expect(e.has_parola).toBe(true);
    expect(e.my_parola_ok).toBe(false);
    expect(JSON.stringify(e)).not.toContain('pbkdf2');
    expect(JSON.stringify(e)).not.toContain('gizli1');
    const row = h.state.env.raw.prepare('SELECT parola_hash FROM events WHERE id = ?').get(e.id) as { parola_hash: string };
    expect(row.parola_hash).toMatch(/^pbkdf2-sha256\$/);
    const plain = await newEvent(owner, [ali], { parola: '' });
    expect(plain.has_parola).toBe(false);
  });

  it('oluşturmada parola denetimi', async () => {
    const { owner, ali } = await setup();
    expect((await createEvent(owner, [ali], { parola: ' abc ' })).json.error).toBe('parola_too_short');
    expect((await createEvent(owner, [ali], { parola: 'x'.repeat(MAX_PAROLA + 1) })).json.error).toBe('parola_too_long');
    expect((await createEvent(owner, [ali], { parola: 1234 })).json.error).toBe('invalid_parola');
  });

  it('davetli başladıktan sonra doğru parolayı girer, geldi işaretlenir', async () => {
    const { owner, ali, ayse } = await setup();
    const e = await newEvent(owner, [ali, ayse], { parola: 'kahve42' });
    expect((await parola(ali, e.id, { parola: 'kahve42' })).json.error).toBe('not_started');
    h.state.clock += HOUR;
    expect((await parola(owner, e.id, { parola: 'kahve42' })).json.error).toBe('not_invited');
    expect((await parola(ali, e.id, {})).json.error).toBe('invalid_parola');
    const wrong = await parola(ali, e.id, { parola: 'yanlis' });
    expect(wrong.status).toBe(403);
    expect(wrong.json.error).toBe('wrong_parola');
    const ok = await parola(ali, e.id, { parola: ' kahve42 ' });
    expect(ok.status).toBe(200);
    expect(ok.json.event.my_parola_ok).toBe(true);
    expect(invitee(ok.json.event, ali)).toMatchObject({ rsvp: 'going', attended: true, parola_ok: true });
    // Diğer davetli başkasının parola durumunu görmez; sahip görür.
    const seen = (await get(ayse, e.id)).json.event;
    expect(invitee(seen, ali).parola_ok).toBeNull();
    expect(seen.my_parola_ok).toBe(false);
    expect(invitee((await get(owner, e.id)).json.event, ali).parola_ok).toBe(true);
    // Tekrar göndermek 200 döner.
    expect((await parola(ali, e.id, { parola: 'baska' })).status).toBe(200);
    // Sahibe "katılıyorum" bildirimi (yanıt değişti).
    expect((await notifications(owner)).notifications.some((n) => n.type === 'event_rsvp')).toBe(true);
  });

  it('parolasız ya da kapanmış etkinlikte girilmez', async () => {
    const { owner, ali } = await setup();
    const plain = await newEvent(owner, [ali]);
    const e = await newEvent(owner, [ali], { parola: 'kahve42' });
    h.state.clock += HOUR;
    expect((await parola(ali, plain.id, { parola: 'kahve42' })).json.error).toBe('no_parola');
    expect((await close(owner, e.id)).status).toBe(200);
    expect((await parola(ali, e.id, { parola: 'kahve42' })).json.error).toBe('event_closed');
  });

  it('başlayınca parolayı girmeyen "geliyorum" gelmedi sayılır; girince ya da sahip işaretleyince geldi olur', async () => {
    const { owner, ali, ayse } = await setup();
    const e = await newEvent(owner, [ali, ayse], { parola: 'kahve42' });
    const plain = await newEvent(owner, [ali]);
    await rsvp(ali, e.id, { rsvp: 'going' });
    await rsvp(ayse, e.id, { rsvp: 'going' });
    await rsvp(ali, plain.id, { rsvp: 'going' });
    expect(invitee((await get(owner, e.id)).json.event, ali).attended).toBeNull();
    h.state.clock += HOUR;
    const now = (await get(owner, e.id)).json.event;
    expect([invitee(now, ali).attended, invitee(now, ayse).attended]).toEqual([false, false]);
    expect(invitee((await get(owner, plain.id)).json.event, ali).attended).toBeNull();
    expect(invitee((await parola(ali, e.id, { parola: 'kahve42' })).json.event, ali).attended).toBe(true);
    const marked = await call('POST', `/events/${e.id}/attendance`, owner.token, { user_id: ayse.id, attended: true });
    expect(invitee(marked.json.event, ayse).attended).toBe(true);
  });

  it('parolalı etkinlik başlayınca yanıt kilitlenir; parolasızda kapanana kadar değişir', async () => {
    const { owner, ali } = await setup();
    const e = await newEvent(owner, [ali], { parola: 'kahve42' });
    const plain = await newEvent(owner, [ali]);
    for (const x of [e, plain]) await rsvp(ali, x.id, { rsvp: 'going' });
    h.state.clock = e.starts_at - 1;
    expect((await get(ali, e.id)).json.event.permissions.can_rsvp).toBe(true);
    expect((await rsvp(ali, e.id, { rsvp: 'notGoing' })).status).toBe(200);
    expect((await rsvp(ali, e.id, { rsvp: 'going' })).status).toBe(200);
    h.state.clock = e.starts_at;
    const late = await rsvp(ali, e.id, { rsvp: 'notGoing', excuse: 'Hastayım' });
    expect([late.status, late.json.error]).toEqual([409, 'rsvp_locked']);
    const now = (await get(ali, e.id)).json.event;
    expect(now.permissions.can_rsvp).toBe(false);
    expect(invitee(now, ali)).toMatchObject({ rsvp: 'going', attended: false });
    expect((await rsvp(ali, plain.id, { rsvp: 'notGoing' })).status).toBe(200);
  });

  it('parola girişi süre dolunca kapanır; giren geldi kalır, sahip elle düzeltebilir', async () => {
    const { owner, ali, ayse } = await setup();
    const e = await newEvent(owner, [ali, ayse], { parola: 'kahve42' });
    expect(e.parola_closes_at).toBe(e.starts_at + PAROLA_WINDOW_MS);
    expect((await newEvent(owner, [ali])).parola_closes_at).toBeNull();
    await rsvp(ayse, e.id, { rsvp: 'going' });
    h.state.clock = e.starts_at + PAROLA_WINDOW_MS - 1;
    expect((await parola(ali, e.id, { parola: 'kahve42' })).status).toBe(200);
    h.state.clock += 1;
    const late = await parola(ayse, e.id, { parola: 'kahve42' });
    expect([late.status, late.json.error]).toEqual([409, 'parola_closed']);
    expect((await parola(ali, e.id, { parola: 'kahve42' })).status).toBe(200);
    const now = (await get(owner, e.id)).json.event;
    expect([invitee(now, ali).attended, invitee(now, ayse).attended]).toEqual([true, false]);
    const fixed = await call('POST', `/events/${e.id}/attendance`, owner.token, { user_id: ayse.id, attended: true });
    expect(invitee(fixed.json.event, ayse).attended).toBe(true);
  });

  it('kapanışta parolayı girmeyen gelmedi yazılır ve puan kazanmaz', async () => {
    const { owner, ali, ayse } = await setup();
    const e = await newEvent(owner, [ali, ayse], { parola: 'kahve42' });
    await rsvp(ali, e.id, { rsvp: 'going' });
    await rsvp(ayse, e.id, { rsvp: 'going' });
    h.state.clock += HOUR;
    await parola(ali, e.id, { parola: 'kahve42' });
    const closed = (await close(owner, e.id)).json.event;
    expect([invitee(closed, ali).attended, invitee(closed, ayse).attended]).toEqual([true, false]);
    const stats = async (u: User) => (await call('GET', '/me/stats', u.token)).json.stats;
    expect(await stats(ali)).toMatchObject({ kept: 1, broke: 0 });
    expect(await stats(ayse)).toMatchObject({ kept: 0, broke: 1 });
    expect((await stats(ayse)).score).toBeLessThan((await stats(ali)).score);
    expect((await notifications(ayse)).notifications.some((n) => n.type === 'event_closed')).toBe(false);
  });

  it('çok hatalı denemede bekletir', async () => {
    const { owner, ali } = await setup();
    const e = await newEvent(owner, [ali], { parola: 'kahve42' });
    h.state.clock += HOUR;
    for (let i = 0; i < PAROLA_FREE_FAILS; i++) expect((await parola(ali, e.id, { parola: `yanlis${i}` })).status).toBe(403);
    const locked = await parola(ali, e.id, { parola: 'kahve42' });
    expect(locked.status).toBe(429);
    expect(locked.json.error).toBe('too_many_attempts');
  });
});
