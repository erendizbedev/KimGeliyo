/** Gecikenin zilini çaldırma ve fotoğraf kapsülü. */
import { beforeEach, describe, expect, it } from 'vitest';

import { RING_GAP_MS, RING_WINDOW_MS } from '../src/events';
import { CAPSULE_ADD_MS, CAPSULE_MAX_BYTES, capsuleOpensAt, runCapsules } from '../src/kapsul';
import { harness, HOUR, type Json, type User } from './helpers';

const h = harness();
const { call, raw, user, follow, createEvent, notifications } = h;
const jpeg = (n = 64) => {
  const b = Buffer.alloc(n, 7);
  b.set([0xff, 0xd8, 0xff, 0xe0], 0);
  b.set([0xff, 0xd9], n - 2);
  return b.toString('base64');
};
const types = async (u: User) => (await notifications(u)).notifications.map((n) => n.type as string);

let ali: User, veli: User, can: User, ece: User;
beforeEach(async () => {
  h.reset();
  [ali, veli, can, ece] = [await user('ali'), await user('veli'), await user('can'), await user('ece')];
  for (const u of [veli, can, ece]) await follow(ali, u);
});

async function started(extra: Json = {}) {
  const e = (await createEvent(ali, [veli, can, ece], extra)).json.event as Json;
  for (const u of [veli, can]) await call('POST', `/events/${e.id}/rsvp`, u.token, { rsvp: 'going' });
  h.state.clock = e.starts_at + 60_000;
  return e;
}
const ring = (by: User, id: string, to: User) => call('POST', `/events/${id}/ring/${to.id}`, by.token);
const inv = (e: Json, u: User) => e.invitees.find((i: Json) => i.id === u.id) as Json;

describe('zil', () => {
  it('sahip ve gelen davetli çalar; bildirim gider; ara ve sınır herkese ortaktır', async () => {
    const e = await started();
    const seen = (await call('GET', `/events/${e.id}`, ali.token)).json.event;
    expect([inv(seen, veli).can_ring, inv(seen, ece).can_ring]).toEqual([true, false]);
    const r = await ring(ali, e.id, veli);
    expect(r.status).toBe(200);
    expect(inv(r.json.event, veli).ring_next_at).toBe(h.state.clock + RING_GAP_MS);
    const n = (await notifications(veli)).notifications[0];
    expect(n).toMatchObject({ type: 'event_ring', user: { id: ali.id }, event: { id: e.id } });
    expect((await ring(can, e.id, veli)).json).toMatchObject({ error: 'ring_too_soon', retryAfterMs: RING_GAP_MS });
    for (let i = 0; i < 2; i++) {
      h.state.clock += RING_GAP_MS;
      expect((await ring(can, e.id, veli)).status).toBe(200);
    }
    h.state.clock += RING_GAP_MS;
    expect((await ring(ali, e.id, veli)).json.error).toBe('ring_limit');
    expect((await types(veli)).filter((x) => x === 'event_ring')).toHaveLength(3);
  });

  it('zamanı, çalanı ve hedefi denetler', async () => {
    const e = (await createEvent(ali, [veli, can, ece])).json.event;
    for (const u of [veli, can]) await call('POST', `/events/${e.id}/rsvp`, u.token, { rsvp: 'going' });
    const err = async (by: User, to: User) => (await ring(by, e.id, to)).json.error;
    expect(await err(ali, veli)).toBe('not_started');
    h.state.clock = e.starts_at;
    expect(await err(ece, veli)).toBe('cannot_ring');
    expect(await err(await user('yabanci'), veli)).toBe('event_not_found');
    expect(await err(ali, ece)).toBe('not_going');
    expect(await err(veli, veli)).toBe('invalid_invitee');
    expect(await err(veli, ali)).toBe('invalid_invitee');
    await call('POST', `/events/${e.id}/attendance`, ali.token, { user_id: veli.id, attended: true });
    expect(await err(ali, veli)).toBe('not_late');
    h.state.clock = e.starts_at + RING_WINDOW_MS;
    expect(await err(ali, can)).toBe('ring_closed');
    await call('POST', `/events/${e.id}/close`, ali.token);
    expect(await err(ali, can)).toBe('event_closed');
  });

  it('parolalı etkinlikte parolayı girmeyen çalamaz, zili çalınabilir; engelliye bildirim gitmez', async () => {
    const e = await started({ parola: 'kapı1' });
    expect((await ring(can, e.id, veli)).json.error).toBe('cannot_ring');
    expect((await call('POST', `/events/${e.id}/parola`, can.token, { parola: 'kapı1' })).status).toBe(200);
    await call('POST', `/users/${can.id}/block`, veli.token);
    expect((await ring(can, e.id, veli)).status).toBe(200);
    expect(await types(veli)).not.toContain('event_ring');
    expect((await ring(ali, e.id, can)).json.error).toBe('not_late');
  });
});

describe('fotoğraf kapsülü', () => {
  const put = (u: User, id: string, data: unknown = jpeg()) => call('PUT', `/events/${id}/capsule`, u.token, { data });
  async function closed() {
    const e = await started();
    await call('POST', `/events/${e.id}/attendance`, ali.token, { user_id: can.id, attended: false });
    expect((await call('POST', `/events/${e.id}/close`, ali.token)).status).toBe(200);
    return e;
  }

  it('açılış bir yıl sonra aynı gün ve saat; 29 Şubat 28 olur', () => {
    const tr = (y: number, m: number, d: number, hh: number) => Date.UTC(y, m - 1, d, hh - 3);
    expect(capsuleOpensAt(tr(2026, 12, 11, 20))).toBe(tr(2027, 12, 11, 20));
    expect(capsuleOpensAt(tr(2028, 2, 29, 20))).toBe(tr(2029, 2, 28, 20));
    expect(capsuleOpensAt(tr(2027, 1, 1, 1))).toBe(tr(2028, 1, 1, 1));
  });

  it('yalnız katılan, kapanıştan sonra 7 gün içinde, kişi başına bir fotoğraf', async () => {
    const e = await started();
    expect((await put(ali, e.id)).json.error).toBe('event_not_closed');
    await call('POST', `/events/${e.id}/attendance`, ali.token, { user_id: can.id, attended: false });
    await call('POST', `/events/${e.id}/close`, ali.token);
    expect((await put(can, e.id)).json.error).toBe('not_participant');
    expect((await put(ali, e.id, 'bozuk')).json.error).toBe('invalid_image');
    expect((await put(ali, e.id, jpeg(CAPSULE_MAX_BYTES + 1))).json.error).toBe('invalid_image');
    expect((await put(ali, e.id)).json.event.capsule).toMatchObject({ count: 1, mine: true, open: false, opens_at: capsuleOpensAt(e.starts_at) });
    expect((await put(ali, e.id)).json.event.capsule.count).toBe(1);
    const v = (await call('GET', `/events/${e.id}`, veli.token)).json.event;
    expect(v.capsule).toMatchObject({ count: 1, mine: false });
    expect(v.permissions.can_add_capsule).toBe(true);
    expect((await call('GET', `/events/${e.id}`, can.token)).json.event.capsule).toBeNull();
    h.state.clock += CAPSULE_ADD_MS;
    expect((await put(veli, e.id)).json.error).toBe('capsule_closed');
  });

  it('açılana kadar bırakan da göremez; açılınca bir kez bildirilir, katılanlar görür, sahip siler', async () => {
    const e = await closed();
    await put(ali, e.id);
    await put(veli, e.id, jpeg(100));
    const photo = (h.state.env.raw.prepare('SELECT id FROM capsule_photos WHERE user_id = ?').get(veli.id) as Json).id;
    const cron = () => runCapsules({ DB: h.state.env.DB }, h.state.clock);
    h.state.clock = capsuleOpensAt(e.starts_at) - 1;
    // Oturumlar bir yılda dolmuş olabilir: yeniden giriş.
    const login = async (u: User) => (u.token = (await call('POST', '/auth/signin', undefined, { username: u.username, password: 'gizli-sifre1' })).json.token);
    for (const u of [ali, veli, can]) await login(u);
    expect((await call('GET', `/events/${e.id}/capsule`, veli.token)).json.error).toBe('capsule_sealed');
    expect((await call('GET', `/events/${e.id}/capsule/${photo}`, veli.token)).json.error).toBe('capsule_sealed');
    expect(await cron()).toBe(0);
    h.state.clock += 1 + HOUR;
    expect([await cron(), await cron()]).toEqual([1, 0]);
    expect((await types(ali))[0]).toBe('event_capsule');
    expect((await types(veli))[0]).toBe('event_capsule');
    expect(await types(can)).not.toContain('event_capsule');
    expect((await call('GET', `/events/${e.id}/capsule`, can.token)).json.error).toBe('not_participant');
    const list = (await call('GET', `/events/${e.id}/capsule`, veli.token)).json.photos;
    expect(list.map((p: Json) => [p.by.id, p.can_delete])).toEqual([[ali.id, false], [veli.id, true]]);
    const img = await raw('GET', new URL(list[1].url).pathname, ali.token);
    expect([img.status, img.headers.get('content-type'), (await img.arrayBuffer()).byteLength]).toEqual([200, 'image/jpeg', 100]);
    expect((await call('DELETE', `/events/${e.id}/capsule/${list[0].id}`, veli.token)).status).toBe(404);
    expect((await call('DELETE', `/events/${e.id}/capsule/${photo}`, ali.token)).json.event.capsule).toMatchObject({ count: 1, open: true });
  });

  it('geri alınan fotoğraf silinir; boş kapsül bildirilmez; etkinlik silinince kapsül de gider', async () => {
    const e = await closed();
    await put(veli, e.id);
    expect((await call('DELETE', `/events/${e.id}/capsule`, veli.token)).json.event.capsule).toMatchObject({ count: 0, mine: false });
    expect(await runCapsules({ DB: h.state.env.DB }, capsuleOpensAt(e.starts_at))).toBe(0);
    await put(veli, e.id);
    await call('DELETE', `/events/${e.id}`, ali.token);
    expect(h.state.env.raw.prepare('SELECT (SELECT COUNT(*) FROM capsule_photos) + (SELECT COUNT(*) FROM event_capsules) AS n').get()).toEqual({ n: 0 });
  });
});
