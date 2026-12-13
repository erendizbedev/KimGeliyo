import { beforeEach, describe, expect, it } from 'vitest';

import { AVATAR_MAX_BYTES } from '../src/account';
import { isPremiumTestUsername, nextPeriodStart, periodOf } from '../src/premium';
import { BADGES, computeStats, organizerPoints, reasonPoints } from '../src/stats';
import { harness, HOUR, type Json, type User } from './helpers';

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

describe('profil fotoğrafı', () => {
  it('yükler, herkese açık adresten verir, siler', async () => {
    const me = await user('ayse');
    const other = await user('ali', 'private');
    const data = jpeg(1000);
    const r = await call('PUT', '/me/avatar', me.token, { data });
    expect(r.status).toBe(200);
    expect(r.json.user.avatar_url).toBe(`http://localhost/avatars/${me.id}?v=${h.state.clock}`);

    // Oturumsuz, önbelleğe alınabilir JPEG.
    const res = await h.app.request(`/avatars/${me.id}?v=1`, {}, { DB: h.state.env.DB });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/jpeg');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=86400');
    expect(Buffer.from(await res.arrayBuffer()).toString('base64')).toBe(data);

    // Adres her yerde görünür: oturum, profil, arama, takip listeleri.
    const url = r.json.user.avatar_url;
    expect((await call('GET', '/auth/me', me.token)).json.user.avatar_url).toBe(url);
    expect((await call('GET', `/users/${me.id}`, other.token)).json.user.avatar_url).toBe(url);
    expect((await call('GET', '/users/search?q=ayse', other.token)).json.users[0].avatar_url).toBe(url);
    expect((await call('GET', `/users/${other.id}`, me.token)).json.user.avatar_url).toBeNull();

    // Yeni fotoğraf yeni sürüm.
    h.state.clock += 5000;
    const r2 = await call('PUT', '/me/avatar', me.token, { data: `data:image/jpeg;base64,${jpeg(10)}` });
    expect(r2.json.user.avatar_url).toBe(`http://localhost/avatars/${me.id}?v=${h.state.clock}`);

    const d = await call('DELETE', '/me/avatar', me.token);
    expect(d.status).toBe(200);
    expect(d.json.user.avatar_url).toBeNull();
    const gone = await raw('GET', `/avatars/${me.id}`);
    expect(gone.status).toBe(404);
    expect(await gone.json()).toEqual({ error: 'avatar_not_found' });
    expect((await raw('GET', '/avatars/bozuk')).status).toBe(404);
  });

  it('yalnızca en çok 150 KB JPEG kabul edilir', async () => {
    const me = await user('ayse');
    const bad = async (data: unknown) => {
      const r = await call('PUT', '/me/avatar', me.token, { data });
      expect(r.status).toBe(400);
      expect(r.json.error).toBe('invalid_image');
    };
    await bad(undefined);
    await bad(123);
    await bad('');
    await bad('!!!bozuk!!!');
    await bad(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]).toString('base64')); // PNG
    await bad(Buffer.from([0xff, 0xd8]).toString('base64'));
    await bad(jpeg(AVATAR_MAX_BYTES + 1));
    await bad(jpeg(AVATAR_MAX_BYTES * 2));
    expect((await call('PUT', '/me/avatar', me.token, { data: jpeg(AVATAR_MAX_BYTES) })).status).toBe(200);
    expect((await call('PUT', '/me/avatar', undefined, { data: jpeg(10) })).status).toBe(401);
  });
});

describe('ayarlar', () => {
  it('uygulama sesleri varsayılan açık; değiştirilir ve saklanır', async () => {
    const me = await user('ayse');
    const other = await user('ali');
    expect((await call('GET', '/me/settings', me.token)).json).toEqual({ settings: { app_sounds: true } });
    expect((await call('PATCH', '/me/settings', me.token, { app_sounds: false })).json).toEqual({ settings: { app_sounds: false } });
    expect((await call('GET', '/me/settings', me.token)).json.settings.app_sounds).toBe(false);
    expect((await call('GET', '/me/settings', other.token)).json.settings.app_sounds).toBe(true);
    expect((await call('PATCH', '/me/settings', me.token, {})).json.settings.app_sounds).toBe(false);
    expect((await call('PATCH', '/me/settings', me.token, { app_sounds: true })).json.settings.app_sounds).toBe(true);
    for (const b of [{ app_sounds: 'evet' }, { app_sounds: 1 }, { tema: 'koyu' }, { app_sounds: true, x: true }]) {
      const r = await call('PATCH', '/me/settings', me.token, b);
      expect(r.status).toBe(400);
      expect(r.json.error).toBe('invalid_settings');
    }
    expect((await call('GET', '/me/settings')).status).toBe(401);
  });
});

describe('Premium yardımcıları', () => {
  it('test kullanıcı adları büyük/küçük harf ve @ fark etmez', () => {
    expect(isPremiumTestUsername('FATIH')).toBe(true);
    expect(isPremiumTestUsername('@Fambo ')).toBe(true);
    expect(isPremiumTestUsername('fatih2')).toBe(false);
    expect(isPremiumTestUsername(null)).toBe(false);
  });

  it('ay anahtarı ve yenilenme Türkiye saatine göre', () => {
    expect(periodOf(Date.UTC(2026, 0, 31, 20, 59))).toBe('2026-01');
    expect(periodOf(Date.UTC(2026, 0, 31, 21, 0))).toBe('2026-02');
    expect(nextPeriodStart(Date.UTC(2026, 0, 15))).toBe(Date.UTC(2026, 0, 31, 21));
    expect(nextPeriodStart(Date.UTC(2026, 11, 31, 21, 30))).toBe(Date.UTC(2027, 0, 31, 21));
  });
});

describe('sosyal puan ve rozetler', () => {
  it('badges.ts ile aynı formül', () => {
    const inv = (rsvp: string, attended: number | null, excuse: string | null = null, closed = 1, owner_id = 'o1') => ({ owner_id, closed, rsvp, excuse, attended, reason: 'sohbet' });
    const s = computeStats(
      [inv('going', 1), inv('going', 1, null, 1, 'o2'), inv('going', 0), inv('notGoing', null, 'hasta'), inv('notGoing', null), inv('pending', null), inv('going', 1, null, 0)],
      3,
    );
    expect(s).toEqual({
      score: 100 + 10 + 10 - 25 + 0 - 2,
      invited: 7,
      organized: 3,
      kept: 2,
      broke: 1,
      declined_with_excuse: 1,
      declined_no_excuse: 1,
      organizers: 2,
      keep_rate: 2 / 3,
      organizer_points: 0,
    });
    expect(computeStats([inv('going', 0), inv('going', 0), inv('going', 0), inv('going', 0), inv('going', 0)], 0).score).toBe(0);
  });

  it('etkinlik puanı kademeli, rozet çarpanı ve organizatör yoğunluk çarpanı', () => {
    expect([reasonPoints('okey-partisi'), reasonPoints('kahve'), reasonPoints('hali-saha'), reasonPoints('dugun'), reasonPoints('yok')]).toEqual([10, 15, 20, 25, 15]);
    // 2 halı saha (+20 +20 = 140), 3. gelişte Sözüne sadık yok (kept 2) → +20 = 160; 4.: rozet var (≥130, 3 gelme) → 20 × 1,25 = 25
    const hs = (t: number) => ({ owner_id: 'o1', closed: 1, rsvp: 'going', excuse: null, attended: 1, reason: 'hali-saha', closed_at: t });
    expect(computeStats([hs(1), hs(2), hs(3), hs(4)], 0).score).toBe(100 + 20 + 20 + 20 + 25);
    expect(organizerPoints('hali-saha', 9, 10)).toBe(96);
    expect(organizerPoints('kahve', 0, 3)).toBe(0);
    expect(organizerPoints('dugun', 20, 20)).toBe((25 + 30 + 10) * 3);
    const s = computeStats([], 1, [{ reason: 'hali-saha', closed_at: 5, came: 9, promised: 10 }]);
    expect(s).toMatchObject({ score: 196, organizer_points: 96 });
  });

  async function keptEvents(owner: User, guest: User, n: number) {
    for (let i = 0; i < n; i++) {
      const e = (await createEvent(owner, [guest])).json.event as Json;
      await call('POST', `/events/${e.id}/rsvp`, guest.token, { rsvp: 'going' });
      h.state.clock += 2 * HOUR;
      expect((await call('POST', `/events/${e.id}/close`, owner.token)).status).toBe(200);
    }
  }

  it('@kimgeliyo hesabında tüm rozetler açık', async () => {
    const kg = await user('kimgeliyo');
    const r = await call('GET', '/me/stats', kg.token);
    expect(r.json.badges.map((b: Json) => b.key)).toEqual(BADGES.map((b) => b.key));
    expect(r.json.next_badge).toBeNull();
    expect(r.json.stats.score).toBe(100);
  });

  it('kapanmış etkinliklerden hesaplanır; rozet ve sıradaki rozet', async () => {
    const owner = await user('fambo');
    const guest = await user('misafir');
    await follow(owner, guest);
    let r = await call('GET', '/me/stats', guest.token);
    expect(r.status).toBe(200);
    expect(r.json.stats).toMatchObject({ score: 100, invited: 0, organized: 0, kept: 0, keep_rate: 0 });
    expect(r.json.badges).toEqual([]);
    expect(r.json.next_badge).toMatchObject({ key: 'sozune-sadik', name: 'Sözüne sadık', min_score: 130, min_kept: 3 });

    await keptEvents(owner, guest, 3);
    // Kapanmamış davet: sayılır ama puan etkisi yok.
    await createEvent(owner, [guest]);
    r = await call('GET', '/me/stats', guest.token);
    expect(r.json.stats).toMatchObject({ score: 145, invited: 4, kept: 3, broke: 0, organizers: 1, keep_rate: 1 });
    expect(r.json.badges.map((b: Json) => b.key)).toEqual(['sozune-sadik']);
    expect(r.json.next_badge.key).toBe('kesin-gelir');
    expect((await call('GET', '/me/stats', owner.token)).json.stats).toMatchObject({ organized: 4, invited: 0, score: 100 + 3 * 27, organizer_points: 81 });
  });

  it('başkasının puanı yalnızca gizlilik izin verirse', async () => {
    const viewer = await user('bakan');
    const pub = await user('acik');
    const fol = await user('takipci', 'followers');
    const priv = await user('gizli', 'private');
    expect((await call('GET', `/users/${pub.id}/stats`, viewer.token)).json.stats.score).toBe(100);
    let r = await call('GET', `/users/${fol.id}/stats`, viewer.token);
    expect(r.status).toBe(403);
    expect(r.json.error).toBe('profile_hidden');
    await follow(viewer, fol);
    expect((await call('GET', `/users/${fol.id}/stats`, viewer.token)).status).toBe(200);
    await follow(viewer, priv);
    expect((await call('GET', `/users/${priv.id}/stats`, viewer.token)).json.error).toBe('profile_hidden');
    expect((await call('GET', `/users/${priv.id}/stats`, priv.token)).status).toBe(200);
    expect((await call('GET', `/users/${crypto.randomUUID()}/stats`, viewer.token)).json.error).toBe('user_not_found');
    expect((await call('GET', '/users/bozuk/stats', viewer.token)).status).toBe(404);
    expect((await call('GET', `/users/${pub.id}/stats`)).status).toBe(401);
  });
});
