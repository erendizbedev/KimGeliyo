import { describe, expect, it } from '@jest/globals';

import { ICONS } from '@/components/kimgeliyo/icon-data';
import { ApiError } from '@/lib/api-client';
import { EVENT_REASONS } from '@/lib/event-reasons';
import {
  createKimGeliyoService,
  EventValidationError,
  eventToShow,
  inviteMessage,
  kurulanEtkinlik,
  mapsUrl,
  myInvite,
  isParolaValid,
  needsClosing,
  needsParola,
  parseEvent,
  validateEvent,
  type NewEventInput,
} from '@/lib/kimgeliyo-service';
import { errorToMessage } from '@/lib/errors';
import { BASE, fakeFetch, person, serverEvent, TOKEN, type Call, type Reply } from './yardimci/sahte-sunucu';

const NOW = Date.parse('2026-12-07T12:00:00Z');

function make(replies: Reply[] | ((call: Call) => Reply), opts: { token?: string | null; onUnauthorized?: () => void } = {}) {
  const { fetch, calls } = fakeFetch(replies);
  const token = opts.token === undefined ? TOKEN : opts.token;
  const svc = createKimGeliyoService({
    baseUrl: `${BASE}/`,
    fetch,
    getToken: async () => token,
    onUnauthorized: opts.onUnauthorized,
    now: () => NOW,
    timeoutMs: 50,
    retryDelaysMs: [],
  });
  return { svc, calls };
}

const ok = (event: unknown = serverEvent()): Reply => ({ status: 200, body: { event } });
const fail = (status: number, error: string, extra: Record<string, unknown> = {}): Reply => ({ status, body: { error, ...extra } });

const input = (over: Partial<NewEventInput> = {}): NewEventInput => ({
  reason: 'hali-saha',
  title: '  Cumartesi maçı ',
  startsAt: '2026-12-10T18:00:00Z',
  inviteeIds: ['u1', 'u2', 'u2'],
  location: { name: ' Moda ', address: '' },
  details: ' top getir ',
  notes: '',
  ...over,
});

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return (e as { code?: string; field?: string }).code ?? (e as { field: string }).field;
  }
  throw new Error('hata bekleniyordu');
}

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

describe('form denetimi (sunucuya gitmeden)', () => {
  it('denetim hataları', () => {
    expect(validateEvent(input({ reason: 'yok' }), NOW)).toBe('reason');
    expect(validateEvent(input({ startsAt: '' }), NOW)).toBe('startsAt');
    expect(validateEvent(input({ startsAt: '2026-12-01T10:00:00Z' }), NOW)).toBe('past');
    expect(validateEvent(input({ inviteeIds: [] }), NOW)).toBe('invitees');
    expect(validateEvent(input({ title: 'x'.repeat(81) }), NOW)).toBe('title');
    expect(validateEvent(input(), NOW)).toBeNull();
  });
  it('hatalı formda istek atılmaz; Türkçe mesaj errorToMessage ile gösterilir', async () => {
    const { svc, calls } = make([]);
    const err = await svc.createEvent(input({ inviteeIds: [] })).catch((e) => e);
    expect(err).toBeInstanceOf(EventValidationError);
    expect(err.field).toBe('invitees');
    expect(errorToMessage(err)).toBe('En az bir kişi seç.');
    expect(calls).toHaveLength(0);
  });
});

describe('davet kartını sunucu tanımıyorsa', () => {
  it('etkinlik kartsız kurulur', async () => {
    const { svc, calls } = make([fail(400, 'invalid_invite_card'), ok()]);
    await svc.createEvent(input({ inviteCardId: 'hali-saha-isik' }));
    expect(calls).toHaveLength(2);
    expect(calls.map((c) => (c.body as { invite_card_id: unknown }).invite_card_id)).toEqual(['hali-saha-isik', null]);
  });
  it('başka hatada ya da kartsız istekte yeniden denenmez', async () => {
    const bir = make([fail(403, 'premium_required')]);
    expect(await codeOf(bir.svc.createEvent(input({ inviteCardId: 'hali-saha-isik' })))).toBe('premium_required');
    expect(bir.calls).toHaveLength(1);
    const iki = make([fail(400, 'invalid_invite_card')]);
    expect(await codeOf(iki.svc.createEvent(input()))).toBe('invalid_invite_card');
    expect(iki.calls).toHaveLength(1);
  });
});

describe('sunucu etkinliğini okuma', () => {
  it('alanlar uygulama biçimine çevrilir', () => {
    const raw = serverEvent({
      my_role: 'invitee',
      location: { name: 'Moda', address: 'Kadıköy' },
      closed_at: Date.parse('2026-12-21T10:00:00Z'),
      invite_card_id: 'yastik-pamuk',
      invitees: [
        { id: 'a', rsvp: 'going', attended: true, responded_at: Date.parse('2026-12-02T10:00:00Z') },
        { id: 'b', rsvp: 'notGoing', excuse: 'iş', responded_at: Date.parse('2026-12-03T10:00:00Z') },
        { id: 'c' },
      ],
      reactions: { like: { count: 2, mine: true }, heart: { count: 1, mine: false } },
      comments: [{ id: 'c1', author: person('a'), text: 'Süperdi', created_at: Date.parse('2026-12-21T12:00:00Z'), reactions: { heart: { count: 1, mine: true } }, can_delete: true }],
      permissions: { can_comment: true, can_rsvp: true },
    });
    const e = parseEvent(raw)!;
    expect(e).toMatchObject({
      id: 'ev1',
      ownerId: 'sahip',
      myRole: 'invitee',
      title: 'Kahve',
      startsAt: '2026-12-20T18:00:00.000Z',
      closedAt: '2026-12-21T10:00:00.000Z',
      location: { name: 'Moda', address: 'Kadıköy' },
      inviteCardId: 'yastik-pamuk',
      inviteeIds: ['a', 'b', 'c'],
      counts: { going: 1, notGoing: 1, pending: 1 },
      reactions: { like: { count: 2, mine: true }, heart: { count: 1, mine: false } },
    });
    expect(e.attendees).toEqual({
      a: { rsvp: 'going', attended: true },
      b: { rsvp: 'notGoing', excuse: 'iş', attended: null },
      c: { rsvp: 'pending', attended: null },
    });
    expect(e.invitees[1]).toMatchObject({ id: 'b', full_name: 'B', excuse: 'iş', respondedAt: Date.parse('2026-12-03T10:00:00Z') });
    expect(e.comments[0]).toMatchObject({ id: 'c1', authorId: 'a', text: 'Süperdi', canDelete: true, createdAt: '2026-12-21T12:00:00.000Z' });
    expect(e.comments[0].reactions).toEqual({ heart: { count: 1, mine: true, users: [] }, like: { count: 0, mine: false, users: [] }, eyes: { count: 0, mine: false, users: [] } });
    expect(e.permissions).toMatchObject({ canComment: true, canRsvp: true, canClose: false, canDelete: false });
  });
  it('başlık boşsa sebepten dolar; bozuk satırlar atılır', () => {
    const e = parseEvent(serverEvent({ title: '', reason: 'hali-saha', invitees: [{ id: 'a' }], comments: [null, { text: 'kimliksiz' }] }))!;
    expect(e.title).toBe('Halı saha');
    expect(e.comments).toEqual([]);
    expect(parseEvent({ id: 'x' })).toBeNull();
    expect(parseEvent(null)).toBeNull();
    expect(parseEvent(serverEvent({ starts_at: 'yok' }))).toBeNull();
  });
  it('yardımcılar: benim davetim, kapanış bekliyor mu', () => {
    const e = parseEvent(serverEvent({ invitees: [{ id: 'a', rsvp: 'going' }] }))!;
    expect(myInvite(e, 'a')?.rsvp).toBe('going');
    expect(myInvite(e, 'z')).toBeNull();
    expect(myInvite(e, null)).toBeNull();
    expect(needsClosing(e, Date.parse('2026-12-20T17:59:00Z'))).toBe(false);
    expect(needsClosing(e, Date.parse('2026-12-20T18:00:00Z'))).toBe(true);
    expect(needsClosing({ ...e, closedAt: '2026-12-21T00:00:00Z' }, Date.parse('2026-12-22T00:00:00Z'))).toBe(false);
  });
});

describe('etkinlik ekranında gösterilen', () => {
  it('liste okunamasa (boş) da ekranın okuduğu etkinlik gösterilir; listede varsa güncel olan', () => {
    const loaded = parseEvent(serverEvent({ title: 'Eski' }))!;
    const fresh = { ...loaded, title: 'Yeni' };
    expect(eventToShow([], loaded.id, loaded)).toBe(loaded);
    expect(eventToShow([fresh], loaded.id, loaded)).toBe(fresh);
    expect(eventToShow([], loaded.id, null)).toBeUndefined();
    expect(eventToShow([], 'baska', loaded)).toBeUndefined();
  });
});

describe('uçlar', () => {
  it('GET /events?scope=all: liste, yakın olan önce, bozuklar atılır, oturum anahtarıyla', async () => {
    const later = serverEvent({ id: 'b', starts_at: Date.parse('2026-12-30T10:00:00Z') });
    const sooner = serverEvent({ id: 'a', starts_at: Date.parse('2026-12-09T10:00:00Z') });
    const { svc, calls } = make([{ status: 200, body: { events: [later, { id: 'bozuk' }, sooner] } }]);
    const list = await svc.listEvents();
    expect(list.map((e) => e.id)).toEqual(['a', 'b']);
    expect(calls[0]).toMatchObject({ method: 'GET', path: '/events?scope=all', auth: `Bearer ${TOKEN}` });
  });
  it('scope seçilebilir; liste yoksa boş', async () => {
    const { svc, calls } = make([{ status: 200, body: {} }, { status: 200, body: { events: [] } }]);
    expect(await svc.listEvents('upcoming')).toEqual([]);
    expect(await svc.listEvents('past')).toEqual([]);
    expect(calls.map((c) => c.path)).toEqual(['/events?scope=upcoming', '/events?scope=past']);
  });
  it('GET /events/:id; kimlik adrese kodlanır; yoksa event_not_found', async () => {
    const { svc, calls } = make([ok(), fail(404, 'event_not_found')]);
    expect((await svc.getEvent('ev 1/x')).id).toBe('ev1');
    expect(calls[0].path).toBe('/events/ev%201%2Fx');
    const err = await svc.getEvent('yok').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('event_not_found');
    expect(err.message).toBe('Bu etkinlik bulunamadı. Silinmiş olabilir.');
  });
  it('POST /events: snake_case gövde, ms zaman, tekrarsız davetliler, kırpılmış metinler', async () => {
    const { svc, calls } = make([ok()]);
    await svc.createEvent(input({ inviteCardId: 'yastik-pamuk' }));
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/events', contentType: 'application/json' });
    expect(calls[0].body).toEqual({
      reason: 'hali-saha',
      title: 'Cumartesi maçı',
      starts_at: Date.parse('2026-12-10T18:00:00Z'),
      invitee_ids: ['u1', 'u2'],
      location: { name: 'Moda', address: '' },
      details: 'top getir',
      notes: '',
      invite_card_id: 'yastik-pamuk',
      parola: null,
    });
  });
  it('POST /events: boş konum ve kart null gider', async () => {
    const { svc, calls } = make([ok()]);
    await svc.createEvent(input({ location: { name: ' ', address: '' }, inviteCardId: null }));
    expect(calls[0].body).toMatchObject({ location: null, invite_card_id: null });
  });
  it('aylık hak dolu: monthly_limit_reached, yenilenme tarihiyle Türkçe', async () => {
    const resets = Date.parse('2026-12-31T21:00:00Z');
    const { svc } = make([fail(403, 'monthly_limit_reached', { resets_at: resets })]);
    const err = await svc.createEvent(input()).catch((e) => e);
    expect(err.code).toBe('monthly_limit_reached');
    expect(err.resetsAt).toBe(resets);
    expect(err.message).toContain('1 Ocak');
    expect(err.message).toContain('Premium');
  });
  it('kilitli sebep: premium_required', async () => {
    const { svc } = make([fail(403, 'premium_required')]);
    const err = await svc.createEvent(input()).catch((e) => e);
    expect(err.code).toBe('premium_required');
    expect(err.message).toContain('Premium');
  });
  it('DELETE /events/:id; sahip değilse not_owner', async () => {
    const { svc, calls } = make([{ status: 200, body: { ok: true } }, fail(403, 'not_owner')]);
    await svc.deleteEvent('ev1');
    expect(calls[0]).toMatchObject({ method: 'DELETE', path: '/events/ev1', body: undefined });
    expect(await codeOf(svc.deleteEvent('ev1'))).toBe('not_owner');
  });
  it('POST /events/:id/rsvp: katılıyorum mazeretsiz; katılamıyorum kırpılmış mazeretle', async () => {
    const { svc, calls } = make(() => ok());
    await svc.setRsvp('ev1', 'going', 'gözükmesin');
    await svc.setRsvp('ev1', 'notGoing', '  işim var ');
    await svc.setRsvp('ev1', 'notGoing', '   ');
    await svc.setRsvp('ev1', 'notGoing');
    expect(calls.map((c) => [c.method, c.path])).toEqual(Array(4).fill(['POST', '/events/ev1/rsvp']));
    expect(calls.map((c) => c.body)).toEqual([
      { rsvp: 'going', excuse: null },
      { rsvp: 'notGoing', excuse: 'işim var' },
      { rsvp: 'notGoing', excuse: null },
      { rsvp: 'notGoing', excuse: null },
    ]);
  });
  it('yanıt hataları Türkçe: not_invited, event_closed', async () => {
    const { svc } = make([fail(403, 'not_invited'), fail(409, 'event_closed')]);
    expect((await svc.setRsvp('ev1', 'going').catch((e) => e)).message).toBe('Bu etkinliğe davetli değilsin.');
    expect(await codeOf(svc.setRsvp('ev1', 'going'))).toBe('event_closed');
  });
  it('POST /events/:id/attendance {user_id, attended}', async () => {
    const { svc, calls } = make(() => ok());
    await svc.setAttendance('ev1', 'u1', true);
    await svc.setAttendance('ev1', 'u1', null);
    expect(calls.map((c) => c.body)).toEqual([{ user_id: 'u1', attended: true }, { user_id: 'u1', attended: null }]);
    expect(calls[0].path).toBe('/events/ev1/attendance');
  });
  it('POST /events/:id/close; saat gelmeden not_started', async () => {
    const { svc, calls } = make([ok(serverEvent({ closed_at: NOW })), fail(409, 'not_started')]);
    expect((await svc.closeEvent('ev1')).closedAt).toBe(new Date(NOW).toISOString());
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/events/ev1/close', body: undefined });
    expect((await svc.closeEvent('ev1').catch((e) => e)).message).toBe('Etkinlik saati gelmeden yoklama alınamaz.');
  });
  it('POST /events/:id/comments: kırpılır; boş ve uzun yorum sunucuya gitmez', async () => {
    const { svc, calls } = make(() => ok());
    await svc.addComment('ev1', '  güzeldi ');
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/events/ev1/comments', body: { text: 'güzeldi' } });
    expect(await codeOf(svc.addComment('ev1', '   '))).toBe('empty_comment');
    expect(await codeOf(svc.addComment('ev1', 'x'.repeat(501)))).toBe('comment_too_long');
    expect(calls).toHaveLength(1);
  });
  it('DELETE /events/:id/comments/:cid', async () => {
    const { svc, calls } = make([ok(), fail(403, 'cannot_delete_comment')]);
    await svc.deleteComment('ev1', 'c 1');
    expect(calls[0]).toMatchObject({ method: 'DELETE', path: '/events/ev1/comments/c%201' });
    expect(await codeOf(svc.deleteComment('ev1', 'c2'))).toBe('cannot_delete_comment');
  });
  it('POST /events/:id/reactions: etkinliğe comment_id null, yoruma kimlikle; bilinmeyen tür gitmez', async () => {
    const { svc, calls } = make(() => ok());
    await svc.toggleReaction('ev1', 'heart');
    await svc.toggleReaction('ev1', 'like', 'c1');
    expect(calls.map((c) => c.body)).toEqual([
      { kind: 'heart', comment_id: null },
      { kind: 'like', comment_id: 'c1' },
    ]);
    expect(await codeOf(svc.toggleReaction('ev1', 'bomba' as 'like'))).toBe('invalid_reaction');
    expect(calls).toHaveLength(2);
  });
  it('etkinlik dönmesi gereken uçta bozuk cevap: server_unavailable', async () => {
    const { svc } = make([{ status: 200, body: { event: { id: 'x' } } }, { status: 200, body: {} }]);
    expect(await codeOf(svc.getEvent('x'))).toBe('server_unavailable');
    expect(await codeOf(svc.closeEvent('x'))).toBe('server_unavailable');
  });
});

describe('oturum ve bağlantı', () => {
  it('anahtar yoksa istek atılmaz: not_signed_in', async () => {
    const { svc, calls } = make([], { token: null });
    expect(await codeOf(svc.listEvents())).toBe('not_signed_in');
    expect(calls).toHaveLength(0);
  });
  it('sunucu 401: not_signed_in ve oturum düştü bildirilir', async () => {
    let dropped = 0;
    const { svc } = make([fail(401, 'not_signed_in')], { onUnauthorized: () => dropped++ });
    expect(await codeOf(svc.listEvents())).toBe('not_signed_in');
    expect(dropped).toBe(1);
  });
  it('internet yok, zaman aşımı, bozuk cevap, 5xx: Türkçe bağlantı hataları', async () => {
    const { svc } = make(['offline', 'hang', 'bad-json', fail(500, 'server_error')]);
    expect(await codeOf(svc.listEvents())).toBe('network_error');
    expect(await codeOf(svc.listEvents())).toBe('timeout');
    expect(await codeOf(svc.listEvents())).toBe('server_unavailable');
    expect(await codeOf(svc.listEvents())).toBe('server_unavailable');
  });
  it('çok sık etkinlik: too_many_requests, bekleme süresiyle', async () => {
    const { svc } = make([{ status: 429, body: { error: 'too_many_attempts' }, headers: { 'Retry-After': '120' } }]);
    const err = await svc.createEvent(input()).catch((e) => e);
    expect(err.code).toBe('too_many_requests');
    expect(err.retryAfterMs).toBe(120_000);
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
    const m = inviteMessage({ reason: 'hali-saha', title: 'Perşembe Maçı', location: { name: 'Moda', address: 'Kadıköy' } }, 'Fambo', '12 Aralık', 'https://kimgeliyo.com/e/42');
    expect(m).toBe(
      ['⚽ Kadro kuruluyor, formanın numarasını sen seç!', '', 'Perşembe Maçı', '📅 12 Aralık', '📍 Moda, Kadıköy', '', 'Fambo takımı topluyor. Sahada mısın?', 'https://kimgeliyo.com/e/42'].join('\n'),
    );
  });
});

describe('etkinlik parolası', () => {
  it('isParolaValid: yoksa geçerli, kırpılmış 4-64 karakter', () => {
    expect(isParolaValid(null)).toBe(true);
    expect(isParolaValid(undefined)).toBe(true);
    expect(isParolaValid(' abc ')).toBe(false);
    expect(isParolaValid('abcd')).toBe(true);
    expect(isParolaValid('x'.repeat(65))).toBe(false);
  });
  it('validateEvent kısa parolada parola hatası verir', () => {
    expect(validateEvent(input({ parola: 'ab' }), NOW)).toBe('parola');
    expect(validateEvent(input({ parola: 'kahve42' }), NOW)).toBeNull();
  });
  it('POST /events parolayı kırpıp gönderir', async () => {
    const { svc, calls } = make([ok()]);
    await svc.createEvent(input({ parola: ' kahve42 ' }));
    expect(calls[0].body).toMatchObject({ parola: 'kahve42' });
  });
  it('has_parola ve my_parola_ok okunur', () => {
    const e = parseEvent({ ...serverEvent(), has_parola: true, my_parola_ok: false })!;
    expect(e.hasParola).toBe(true);
    expect(e.myParolaOk).toBe(false);
    expect(parseEvent(serverEvent())!.hasParola).toBe(false);
  });
  it('needsParola: başlamış, kapanmamış, davetli, girmemiş', () => {
    const base = { myRole: 'invitee' as const, hasParola: true, myParolaOk: false, startsAt: '2026-12-07T11:00:00Z', closedAt: null };
    expect(needsParola(base, NOW)).toBe(true);
    expect(needsParola({ ...base, startsAt: '2026-12-07T13:00:00Z' }, NOW)).toBe(false);
    expect(needsParola({ ...base, myParolaOk: true }, NOW)).toBe(false);
    expect(needsParola({ ...base, hasParola: false }, NOW)).toBe(false);
    expect(needsParola({ ...base, myRole: 'owner' }, NOW)).toBe(false);
    expect(needsParola({ ...base, closedAt: '2026-12-07T11:30:00Z' }, NOW)).toBe(false);
  });
  it('submitParola: POST /events/:id/parola; yanlışsa wrong_parola', async () => {
    const { svc, calls } = make([ok(), fail(403, 'wrong_parola')]);
    await svc.submitParola('ev1', ' kahve42 ');
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/events/ev1/parola', body: { parola: 'kahve42' } });
    const err = await svc.submitParola('ev1', 'yanlis').catch((e) => e);
    expect(err.code).toBe('wrong_parola');
    expect(await codeOf(svc.submitParola('ev1', '  '))).toBe('invalid_parola');
  });
});

describe('etkinlik görseli', () => {
  it('image_url okunur; yoksa ya da bozuksa null', () => {
    expect(parseEvent(serverEvent({ image_url: 'https://api.test/events/ev1/image?v=2' }))!.imageUrl).toBe('https://api.test/events/ev1/image?v=2');
    expect(parseEvent(serverEvent({}))!.imageUrl).toBeNull();
    expect(parseEvent(serverEvent({ image_url: 'javascript:x' }))!.imageUrl).toBeNull();
  });
  it('PUT ve DELETE /events/:id/image', async () => {
    const { svc, calls } = make([ok(), ok()]);
    await svc.setEventImage('ev1', 'QUJD');
    await svc.removeEventImage('ev1');
    expect(calls[0]).toMatchObject({ method: 'PUT', path: '/events/ev1/image', body: { data: 'QUJD' } });
    expect(calls[1]).toMatchObject({ method: 'DELETE', path: '/events/ev1/image' });
  });
});

describe('cevabı kaybolan oluşturma', () => {
  const ev = parseEvent(serverEvent())!;
  const girdi = { reason: ev.reason, title: ` ${ev.title} `, startsAt: ev.startsAt };
  it('sunucuda kurulmuş etkinlik bulunur; önceden var olan ya da farklı saatteki bulunmaz', () => {
    const benim = { ...ev, myRole: 'owner' as const };
    expect(kurulanEtkinlik([benim], girdi, new Set())).toBe(benim);
    expect(kurulanEtkinlik([benim], girdi, new Set([ev.id]))).toBeUndefined();
    expect(kurulanEtkinlik([{ ...benim, myRole: 'invitee' }], girdi, new Set())).toBeUndefined();
    expect(kurulanEtkinlik([benim], { ...girdi, startsAt: '2030-01-01T00:00:00Z' }, new Set())).toBeUndefined();
  });
  it('cevabın gövdesi donarsa zaman aşımı verir', async () => {
    const { svc } = make(['govde-hang']);
    expect(await codeOf(svc.listEvents())).toBe('timeout');
  });
});
