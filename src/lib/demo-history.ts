import { DEMO_FRIENDS } from '@/lib/demo-friends';
import { findReason } from '@/lib/event-reasons';
import type { Attendee, KimGeliyoEvent } from '@/lib/kimgeliyo-service';

/**
 * Deneme hesabı (fambo) için geçmiş etkinlikler: kim düzenledi, kim geldi, kim gelmedi.
 * Sabit tohumla üretilir: her açılışta aynı sonuç (sunucu yok, cihazda hesaplanır).
 * selfId = giriş yapan kullanıcı; o da bazı etkinlikleri düzenlemiş, bazılarına davetli.
 */
export const DEMO_HISTORY_COUNT = 64;
const FIRST = Date.parse('2026-05-02T17:00:00Z');
const LAST = Date.parse('2026-12-05T17:00:00Z');

const REASONS = [
  'kahve', 'aksam-yemegi', 'hali-saha', 'dogum-gunu', 'sohbet', 'kahvalti', 'ev-misafirligi',
  'sinema', 'piknik', 'konser', 'ozledim', 'mezuniyet', 'kamp', 'nisan', 'bebek-ziyareti', 'hayirli-olsun',
];
const EXCUSES = ['İşim çıktı', 'Şehir dışındayım', 'Hastayım', 'Ailevi bir durum', 'Nöbetim var', 'Sınavım var'];

/** Basit tohumlu rastgele sayı (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Trait = { id: string; reliability: number; popularity: number; host: number };

function pickWeighted<T>(items: T[], weight: (t: T) => number, r: number): T {
  const total = items.reduce((s, t) => s + weight(t), 0);
  let x = r * total;
  for (const t of items) {
    x -= weight(t);
    if (x <= 0) return t;
  }
  return items[items.length - 1];
}

export function demoHistory(selfId: string): KimGeliyoEvent[] {
  const rand = rng(20261207);
  const people: Trait[] = [
    { id: selfId, reliability: 0.92, popularity: 0.75, host: 1.4 },
    ...DEMO_FRIENDS.map((f) => ({
      id: f.id,
      reliability: 0.68 + rand() * 0.32,
      popularity: 0.25 + rand() * 0.75,
      host: rand() < 0.3 ? 1.2 + rand() : 0.15 + rand() * 0.4,
    })),
  ];
  const events: KimGeliyoEvent[] = [];
  const step = (LAST - FIRST) / (DEMO_HISTORY_COUNT - 1);
  for (let i = 0; i < DEMO_HISTORY_COUNT; i++) {
    const owner = pickWeighted(people, (p) => p.host, rand());
    const size = 4 + Math.floor(rand() * 6);
    const pool = people.filter((p) => p.id !== owner.id);
    const invitees: Trait[] = [];
    while (invitees.length < size) {
      const p = pickWeighted(pool, (t) => t.popularity ** 2, rand());
      if (!invitees.includes(p)) invitees.push(p);
    }
    const attendees: Record<string, Attendee> = {};
    for (const p of invitees) {
      if (rand() < 0.78) attendees[p.id] = { rsvp: 'going', attended: rand() < p.reliability };
      else if (rand() < 0.6) attendees[p.id] = { rsvp: 'notGoing', attended: null, excuse: EXCUSES[Math.floor(rand() * EXCUSES.length)] };
      else attendees[p.id] = { rsvp: 'notGoing', attended: null };
    }
    const reason = findReason(REASONS[Math.floor(rand() * REASONS.length)])!;
    // Gün sırayla, saat 11:00-20:30 (Türkiye saati) arasında.
    const day = new Date(FIRST + Math.round(i * step));
    day.setUTCHours(8 + Math.floor(rand() * 10), rand() < 0.5 ? 0 : 30, 0, 0);
    const startsAt = day.toISOString();
    events.push({
      id: `demo-gecmis-${String(i + 1).padStart(2, '0')}`,
      ownerId: owner.id,
      reason: reason.key,
      title: reason.label,
      startsAt,
      inviteeIds: invitees.map((p) => p.id),
      location: null,
      details: '',
      notes: '',
      createdAt: startsAt,
      attendees,
      // Geçmiş etkinlikler organizatörce kapatılmış sayılır (puan kapanışta işlenir).
      closedAt: new Date(day.getTime() + 3 * 3600_000).toISOString(),
      comments: [],
      reactions: [],
      inviteCardId: null,
      helperOrganizerId: null,
      inviteCode: null,
    });
  }
  return events;
}
