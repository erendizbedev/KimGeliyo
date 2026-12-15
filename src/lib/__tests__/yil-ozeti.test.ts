import { describe, expect, it } from '@jest/globals';

import type { Invitee, KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { yilOzeti } from '@/lib/yil-ozeti';

const ME = 'me';
const NOW = Date.parse('2026-12-15T12:00:00');

const kisi = (id: string, rsvp: Invitee['rsvp'] = 'going', attended: boolean | null = true) =>
  ({ id, full_name: id.toUpperCase(), avatar_url: null, rsvp, attended }) as Invitee;

function ev(id: string, startsAt: string, reason: string, ownerId: string, invitees: Invitee[]): KimGeliyoEvent {
  return {
    id,
    startsAt,
    reason,
    ownerId,
    owner: { id: ownerId, full_name: ownerId.toUpperCase(), avatar_url: null },
    invitees,
    inviteeIds: invitees.map((p) => p.id),
    attendees: Object.fromEntries(invitees.map((p) => [p.id, { rsvp: p.rsvp, attended: p.attended }])),
  } as unknown as KimGeliyoEvent;
}

describe('yilOzeti', () => {
  it('bu yılın geçmiş etkinliklerinden katıldığım ve düzenlediklerimi sayar', () => {
    const o = yilOzeti(
      ME,
      [
        ev('a', '2026-03-01T18:00:00', 'hali-saha', 'zeynep', [kisi(ME), kisi('ali')]),
        ev('b', '2026-05-01T18:00:00', 'hali-saha', ME, [kisi('zeynep'), kisi('ali', 'notGoing', null)]),
        ev('c', '2026-06-01T18:00:00', 'kahve', 'zeynep', [kisi(ME, 'going', false)]),
        ev('d', '2026-07-01T18:00:00', 'kahve', 'ali', [kisi(ME, 'notGoing', null)]),
        ev('e', '2025-12-31T18:00:00', 'kahve', ME, [kisi('ali')]),
        ev('f', '2026-12-20T18:00:00', 'kahve', ME, [kisi('ali')]),
        ev('g', '2026-08-01T18:00:00', 'kahve', 'can', [kisi(ME, 'going', null), kisi('zeynep')]),
      ],
      NOW,
    );
    expect(o.yil).toBe(2026);
    expect(o.katildigin).toBe(2);
    expect(o.duzenledigin).toBe(1);
    expect(o.enCokBulustugun?.kisi.id).toBe('zeynep');
    expect(o.enCokBulustugun?.sayi).toBe(3);
    expect(o.enSevdiginTur).toEqual({ reason: 'hali-saha', sayi: 2 });
  });

  it('veri yoksa boş özet verir', () => {
    expect(yilOzeti(ME, [], NOW)).toEqual({ yil: 2026, katildigin: 0, duzenledigin: 0, enCokBulustugun: null, enSevdiginTur: null });
  });
});
