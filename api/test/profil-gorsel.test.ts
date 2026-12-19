import { beforeEach, describe, expect, it } from 'vitest';

import { EVENT_IMAGE_MAX_BYTES } from '../src/events';
import { harness } from './helpers';

const h = harness();
const { call, raw, user, follow, createEvent } = h;

beforeEach(() => h.reset());

function jpeg(size: number): string {
  const b = Buffer.alloc(size, 7);
  b[0] = 0xff;
  b[1] = 0xd8;
  b[2] = 0xff;
  return b.toString('base64');
}

describe('profil: şehir ve sevdiği etkinlikler', () => {
  it('kayıtta şehir alır, boşsa null; favoriler boş dizi', async () => {
    const r = await raw('POST', '/auth/signup', undefined, { fullName: 'Ayşe', username: 'ayse', password: 'gizli-sifre1', city: '  Bursa  ' });
    const j = (await r.json()) as Record<string, any>;
    expect(r.status).toBe(201);
    expect(j.user).toMatchObject({ city: 'Bursa', favorite_reasons: [] });
    const r2 = await raw('POST', '/auth/signup', undefined, { fullName: 'Ali', username: 'ali', password: 'gizli-sifre1' });
    expect(((await r2.json()) as Record<string, any>).user.city).toBeNull();
    const bad = await raw('POST', '/auth/signup', undefined, { fullName: 'Can', username: 'can', password: 'gizli-sifre1', city: 'x'.repeat(41) });
    expect(bad.status).toBe(400);
  });

  it('PATCH /auth/me şehir ve favorileri kaydeder, temizler, doğrular', async () => {
    const me = await user('ayse');
    let r = await call('PATCH', '/auth/me', me.token, { city: ' İstanbul ', favorite_reasons: ['kahve', 'dogum-gunu'] });
    expect(r.status).toBe(200);
    expect(r.json.user).toMatchObject({ city: 'İstanbul', favorite_reasons: ['kahve', 'dogum-gunu'] });
    expect((await call('GET', '/auth/me', me.token)).json.user.favorite_reasons).toEqual(['kahve', 'dogum-gunu']);
    // Başka alan değişince şehir ve favoriler korunur.
    r = await call('PATCH', '/auth/me', me.token, { bio: 'Merhaba' });
    expect(r.json.user).toMatchObject({ city: 'İstanbul', favorite_reasons: ['kahve', 'dogum-gunu'] });
    for (const favorite_reasons of [['kahve', 'kahve'], ['kahve', 'dogum-gunu', 'piknik', 'parti'], ['yok-boyle'], 'kahve']) {
      expect((await call('PATCH', '/auth/me', me.token, { favorite_reasons })).json.error).toBe('invalid_favorite_reasons');
    }
    expect((await call('PATCH', '/auth/me', me.token, { city: 'x'.repeat(41) })).json.error).toBe('invalid_city');
    expect((await call('PATCH', '/auth/me', me.token, { city: 5 })).json.error).toBe('invalid_city');
    r = await call('PATCH', '/auth/me', me.token, { city: null, favorite_reasons: [] });
    expect(r.json.user).toMatchObject({ city: null, favorite_reasons: [] });
    r = await call('PATCH', '/auth/me', me.token, { city: '   ' });
    expect(r.json.user.city).toBeNull();
  });

  it('başkası yalnızca ayrıntıları görebiliyorsa görür (bio gibi)', async () => {
    const me = await user('ayse');
    const other = await user('ali');
    await call('PATCH', '/auth/me', me.token, { city: 'Bursa', favorite_reasons: ['kahve'] });
    let v = await call('GET', `/users/${me.id}`, other.token);
    expect(v.json.user).toMatchObject({ city: 'Bursa', favorite_reasons: ['kahve'] });
    await call('PATCH', '/auth/me', me.token, { privacy: 'private' });
    v = await call('GET', `/users/${me.id}`, other.token);
    expect(v.json.user).toMatchObject({ city: null, favorite_reasons: null });
    await call('PATCH', '/auth/me', me.token, { privacy: 'followers' });
    await follow(other, me);
    v = await call('GET', `/users/${me.id}`, other.token);
    expect(v.json.user).toMatchObject({ city: 'Bursa', favorite_reasons: ['kahve'] });
  });
});

describe('etkinlik görseli', () => {
  it('sahip yükler; davetli görür; yabancıya 404; sahip siler', async () => {
    const owner = await user('sahip');
    const guest = await user('misafir');
    const stranger = await user('yabanci');
    await follow(owner, guest);
    const ev = await createEvent(owner, [guest]);
    expect(ev.status).toBe(201);
    const id = ev.json.event.id as string;
    expect(ev.json.event.image_url).toBeNull();

    const data = jpeg(2000);
    const put = await call('PUT', `/events/${id}/image`, owner.token, { data });
    expect(put.status).toBe(200);
    const url = put.json.event.image_url as string;
    expect(url).toBe(`http://localhost/events/${id}/image?v=${h.state.clock}`);
    expect((await call('GET', `/events/${id}`, guest.token)).json.event.image_url).toBe(url);

    const got = await raw('GET', `/events/${id}/image`, guest.token);
    expect(got.status).toBe(200);
    expect(got.headers.get('Content-Type')).toBe('image/jpeg');
    expect(Buffer.from(await got.arrayBuffer()).toString('base64')).toBe(data);
    expect((await raw('GET', `/events/${id}/image`, stranger.token)).status).toBe(404);
    expect((await raw('GET', `/events/${id}/image`)).status).toBe(401);

    // Yeni görselde sürüm artar.
    const put2 = await call('PUT', `/events/${id}/image`, owner.token, { data: `data:image/jpeg;base64,${jpeg(100)}` });
    expect(put2.json.event.image_url).not.toBe(url);

    expect((await call('PUT', `/events/${id}/image`, guest.token, { data })).status).toBe(403);
    expect((await call('PUT', `/events/${id}/image`, stranger.token, { data })).status).toBe(404);
    expect((await call('DELETE', `/events/${id}/image`, guest.token)).status).toBe(403);

    const del = await call('DELETE', `/events/${id}/image`, owner.token);
    expect(del.status).toBe(200);
    expect(del.json.event.image_url).toBeNull();
    expect((await call('GET', `/events/${id}/image`, owner.token)).json.error).toBe('image_not_found');
  });

  it('geçersiz ya da büyük görseli reddeder; etkinlik silinince görsel de gider', async () => {
    const owner = await user('sahip');
    const guest = await user('misafir');
    await follow(owner, guest);
    const ev = await createEvent(owner, [guest]);
    const id = ev.json.event.id as string;
    expect((await call('PUT', `/events/${id}/image`, owner.token, { data: Buffer.from('png değil').toString('base64') })).json.error).toBe('invalid_image');
    expect((await call('PUT', `/events/${id}/image`, owner.token, {})).json.error).toBe('invalid_image');
    expect((await call('PUT', `/events/${id}/image`, owner.token, { data: jpeg(EVENT_IMAGE_MAX_BYTES + 1) })).json.error).toBe('invalid_image');
    expect((await call('PUT', `/events/${id}/image`, owner.token, { data: jpeg(EVENT_IMAGE_MAX_BYTES) })).status).toBe(200);
    expect((await call('DELETE', `/events/${id}`, owner.token)).status).toBe(200);
    const left = await h.state.env.DB.prepare('SELECT COUNT(*) AS n FROM event_images').first<{ n: number }>();
    expect(left?.n).toBe(0);
  });
});
