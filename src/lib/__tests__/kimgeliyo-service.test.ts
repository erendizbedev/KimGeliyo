import { describe, expect, it } from '@jest/globals';

import { ICONS } from '@/components/kimgeliyo/icon-data';
import { DEMO_FRIENDS } from '@/lib/demo-friends';
import { EVENT_REASONS } from '@/lib/event-reasons';
import { createKimGeliyoService, EventValidationError, inviteMessage, mapsUrl, validateEvent, type NewEventInput } from '@/lib/kimgeliyo-service';
import type { KeyValueStore } from '@/lib/local-auth-service';

function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      data.set(k, v);
    },
    removeItem: async (k) => {
      data.delete(k);
    },
  };
}

const NOW = Date.parse('2026-12-07T12:00:00Z');
function make() {
  let n = 0;
  let now = NOW;
  const svc = createKimGeliyoService({ store: memoryStore(), newId: () => `id${++n}`, now: () => now });
  return { svc, setNow: (t: number) => (now = t) };
}
const input = (over: Partial<NewEventInput> = {}): NewEventInput => ({
  reason: 'hali-saha',
  title: '',
  startsAt: '2026-12-10T18:00:00Z',
  inviteeIds: ['demo-01', 'demo-02', 'demo-02'],
  location: { name: ' Moda ', address: '' },
  details: ' top getir ',
  notes: '',
  ...over,
});

describe('buluşma sebepleri', () => {
  it('en az 15 sebep, anahtarlar tekil, her birinin ikonu var', () => {
    expect(EVENT_REASONS.length).toBeGreaterThanOrEqual(15);
    expect(new Set(EVENT_REASONS.map((r) => r.key)).size).toBe(EVENT_REASONS.length);
    for (const r of EVENT_REASONS) expect(r.icon in ICONS).toBe(true);
  });
  it('istenen sebepler listede', () => {
    const labels = EVENT_REASONS.map((r) => r.label);
    for (const l of ['Konser', 'Halı saha', 'Aile ziyareti', 'Cenaze merasimi', 'Toplantı', 'Sohbet muhabbet', 'Özledim', 'Bebek ziyareti', 'Askerlik uğurlaması', 'Düğün', 'Piknik', 'Sinema'])
      expect(labels).toContain(l);
  });
});

describe('demo arkadaşlar', () => {
  it('25 kişi, tekil kimlik ve kullanıcı adı', () => {
    expect(DEMO_FRIENDS).toHaveLength(25);
    expect(new Set(DEMO_FRIENDS.map((f) => f.id)).size).toBe(25);
    expect(new Set(DEMO_FRIENDS.map((f) => f.username)).size).toBe(25);
  });
  it('yalnızca fambo hesabına eklenir ve bir kez yazılır', async () => {
    const { svc } = make();
    expect(await svc.listFriends('u1', 'fambo')).toHaveLength(25);
    expect(await svc.listFriends('u2', 'baska')).toHaveLength(0);
    expect(await svc.listFriends('u1', 'fambo')).toHaveLength(25);
  });
});

describe('demo arkadaş doğum tarihi', () => {
  it('doğum tarihi olmadan kaydedilmiş eski demo listesine örnek tarih eklenir', async () => {
    const store = memoryStore();
    const old = DEMO_FRIENDS.map(({ birth_date: _b, ...rest }) => rest);
    await store.setItem('kimgeliyo.friends.u1', JSON.stringify([...old, { ...old[0], id: 'baska' }]));
    const svc = createKimGeliyoService({ store, newId: () => 'x', now: () => NOW });
    const list = await svc.listFriends('u1', 'fambo');
    expect(list[0].birth_date).toBe(DEMO_FRIENDS[0].birth_date);
    expect(list[25].birth_date).toBeUndefined();
  });
});

describe('etkinlik', () => {
  it('denetim hataları', () => {
    expect(validateEvent(input({ reason: 'yok' }), NOW)).toBe('reason');
    expect(validateEvent(input({ startsAt: '' }), NOW)).toBe('startsAt');
    expect(validateEvent(input({ startsAt: '2026-12-01T10:00:00Z' }), NOW)).toBe('past');
    expect(validateEvent(input({ inviteeIds: [] }), NOW)).toBe('invitees');
    expect(validateEvent(input({ title: 'x'.repeat(81) }), NOW)).toBe('title');
    expect(validateEvent(input(), NOW)).toBeNull();
  });

  it('kaydeder, başlığı sebepten doldurur, tekrarları atar, listeler', async () => {
    const { svc } = make();
    const ev = await svc.createEvent('u1', input());
    expect(ev.title).toBe('Halı saha');
    expect(ev.inviteeIds).toEqual(['demo-01', 'demo-02']);
    expect(ev.location).toEqual({ name: 'Moda', address: '' });
    expect(ev.details).toBe('top getir');
    expect(ev.attendees['demo-01']).toEqual({ rsvp: 'pending', attended: null });
    await svc.createEvent('u1', input({ startsAt: '2026-12-08T18:00:00Z', title: 'Önce' }));
    expect((await svc.listEvents('u1')).map((e) => e.title)).toEqual(['Önce', 'Halı saha']);
    expect(await svc.listEvents('u2')).toEqual([]);
  });

  it('hatalı girişte kaydetmez', async () => {
    const { svc } = make();
    await expect(svc.createEvent('u1', input({ inviteeIds: [] }))).rejects.toBeInstanceOf(EventValidationError);
    expect(await svc.listEvents('u1')).toEqual([]);
  });

  it('eklenen herkese davet bildirimi sıraya girer; silince kalkar', async () => {
    const { svc } = make();
    const ev = await svc.createEvent('u1', input());
    const q = await svc.listNotifications('u1');
    expect(q.map((n) => n.toFriendId)).toEqual(['demo-01', 'demo-02']);
    expect(q.every((n) => n.status === 'queued' && n.eventId === ev.id)).toBe(true);
    await svc.deleteEvent('u1', ev.id);
    expect(await svc.listEvents('u1')).toEqual([]);
    expect(await svc.listNotifications('u1')).toEqual([]);
  });

  it('yanıt ve yoklama', async () => {
    const { svc, setNow } = make();
    const ev = await svc.createEvent('u1', input());
    await svc.setRsvp('u1', ev.id, 'demo-01', 'going');
    let e = await svc.setRsvp('u1', ev.id, 'demo-02', 'notGoing', ' hastayım ');
    expect(e.attendees['demo-02']).toEqual({ rsvp: 'notGoing', attended: null, excuse: 'hastayım' });
    await expect(svc.setAttendance('u1', ev.id, 'demo-01', true)).rejects.toThrow('saati gelmeden');
    setNow(Date.parse('2026-12-10T20:00:00Z'));
    e = await svc.setAttendance('u1', ev.id, 'demo-01', false);
    expect(e.attendees['demo-01'].attended).toBe(false);
    await expect(svc.setAttendance('u1', ev.id, 'demo-02', true)).rejects.toThrow('katılıyorum');
    await expect(svc.setRsvp('u1', ev.id, 'demo-09', 'going')).rejects.toThrow('davetli değil');
  });
});

describe('harita bağlantısı', () => {
  it('ad ve adresi aramaya koyar', () => {
    expect(mapsUrl({ name: 'Moda Sahili', address: 'Kadıköy' })).toBe(
      'https://www.google.com/maps/search/?api=1&query=Moda%20Sahili%2C%20Kad%C4%B1k%C3%B6y',
    );
  });
});

describe('davet metni', () => {
  it('başlık, tarih ve yeri içerir', () => {
    const m = inviteMessage({ title: 'Halı saha', location: { name: 'Moda', address: 'Kadıköy' } }, 'Fambo', '12 Aralık');
    expect(m).toContain('Fambo seni çağırıyor: "Halı saha"');
    expect(m).toContain('📅 12 Aralık');
    expect(m).toContain('📍 Moda, Kadıköy');
  });
});
