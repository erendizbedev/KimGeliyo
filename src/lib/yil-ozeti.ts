import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import type { PersonSummary } from '@/lib/people-service';

type Kisi = Pick<PersonSummary, 'id' | 'full_name' | 'avatar_url'>;

/** Profildeki "{yıl} ÖZETİN" kutularının verisi (tasarım 30); telefonda etkinliklerden hesaplanır. */
export type YilOzeti = {
  yil: number;
  /** Davetli olup "Katılıyorum" dediğim ve gelmedi işaretlenmeyen geçmiş etkinlikler. */
  katildigin: number;
  /** Düzenlediğim geçmiş etkinlikler. */
  duzenledigin: number;
  /** Bu etkinliklerde en çok bir arada olduğum kişi. */
  enCokBulustugun: { kisi: Kisi; sayi: number } | null;
  /** Bu etkinliklerde en sık görülen buluşma sebebi. */
  enSevdiginTur: { reason: string; sayi: number } | null;
};

/** Etkinliğe gelmiş sayılır: "Katılıyorum" demiş ve yoklamada gelmedi işaretlenmemiş. */
const geldi = (a: { rsvp: string; attended: boolean | null } | undefined) => a?.rsvp === 'going' && a.attended !== false;

/**
 * Takvim yılının (now'ın yılı, yerel saat) başlamış etkinliklerinden özet:
 * katıldıklarım ve düzenlediklerim; en çok buluştuğum kişi ve en sevdiğim tür bu ikisinden sayılır.
 */
export function yilOzeti(me: string, events: readonly KimGeliyoEvent[], now = Date.now()): YilOzeti {
  const yil = new Date(now).getFullYear();
  let katildigin = 0;
  let duzenledigin = 0;
  const kisiler = new Map<string, { kisi: Kisi; sayi: number }>();
  const turler = new Map<string, number>();

  for (const e of events) {
    const t = Date.parse(e.startsAt);
    if (Number.isNaN(t) || t > now || new Date(t).getFullYear() !== yil) continue;
    const sahip = e.ownerId === me;
    if (sahip) duzenledigin++;
    else if (e.inviteeIds.includes(me) && geldi(e.attendees?.[me])) katildigin++;
    else continue;

    if (e.reason) turler.set(e.reason, (turler.get(e.reason) ?? 0) + 1);
    const gorulen = new Map<string, Kisi>();
    if (!sahip && e.owner) gorulen.set(e.ownerId, e.owner);
    for (const p of e.invitees ?? []) if (p.id !== me && geldi(p)) gorulen.set(p.id, p);
    for (const [id, kisi] of gorulen) {
      const k = kisiler.get(id);
      kisiler.set(id, { kisi, sayi: (k?.sayi ?? 0) + 1 });
    }
  }

  const kisi = [...kisiler.values()].sort((a, b) => b.sayi - a.sayi || a.kisi.full_name.localeCompare(b.kisi.full_name, 'tr'))[0];
  const tur = [...turler].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return {
    yil,
    katildigin,
    duzenledigin,
    enCokBulustugun: kisi ?? null,
    enSevdiginTur: tur ? { reason: tur[0], sayi: tur[1] } : null,
  };
}
