import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import { MONTHS_TR } from '@/lib/date-utils';

export type Ranked = { id: string; count: number };

function top(counts: Map<string, number>, limit: number): Ranked[] {
  return [...counts]
    .map(([id, count]) => ({ id, count }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
    .slice(0, limit);
}

/** En çok etkinlik düzenleyenler. */
export function topOrganizers(events: readonly KimGeliyoEvent[], limit = 5): Ranked[] {
  const m = new Map<string, number>();
  for (const e of events) m.set(e.ownerId, (m.get(e.ownerId) ?? 0) + 1);
  return top(m, limit);
}

/** En çok etkinliğe katılanlar ("katılıyorum" deyip gelenler, kapanmış etkinlikler). */
export function topAttendees(events: readonly KimGeliyoEvent[], limit = 5, now = Date.now()): Ranked[] {
  const m = new Map<string, number>();
  for (const e of events) {
    if (!e.closedAt) continue;
    for (const id of e.inviteeIds) {
      const a = e.attendees?.[id];
      if (a?.rsvp === 'going' && a.attended === true) m.set(id, (m.get(id) ?? 0) + 1);
    }
  }
  return top(m, limit);
}

export type HistoryStatus = 'organized' | 'came' | 'noShow' | 'excused' | 'declined' | 'going' | 'pending' | 'unmarked';

export const HISTORY_LABELS: Record<HistoryStatus, string> = {
  organized: 'Düzenledi',
  came: 'Katıldı',
  noShow: 'Söz verdi, gelmedi',
  excused: 'Katılmadı (mazeretli)',
  declined: 'Katılmadı',
  going: 'Katılacak',
  pending: 'Yanıt bekleniyor',
  unmarked: 'Yoklama alınmadı',
};

export type HistoryItem = { event: KimGeliyoEvent; status: HistoryStatus; excuse?: string | null };

/** Kişinin düzenlediği ve davet edildiği etkinlikler, yeniden eskiye. */
export function personHistory(personId: string, events: readonly KimGeliyoEvent[], now = Date.now()): HistoryItem[] {
  const out: HistoryItem[] = [];
  for (const e of events) {
    if (e.ownerId === personId) {
      out.push({ event: e, status: 'organized' });
      continue;
    }
    if (!e.inviteeIds.includes(personId)) continue;
    const a = e.attendees?.[personId];
    const started = Date.parse(e.startsAt) <= now;
    let status: HistoryStatus = 'pending';
    if (a?.rsvp === 'notGoing') status = a.excuse ? 'excused' : 'declined';
    else if (a?.rsvp === 'going') {
      // Geldi/gelmedi yalnızca kapanışta kesinleşir.
      if (!e.closedAt) status = started ? 'unmarked' : 'going';
      else status = a.attended === true ? 'came' : a.attended === false ? 'noShow' : 'unmarked';
    }
    out.push({ event: e, status, excuse: a?.excuse });
  }
  return out.sort((x, y) => Date.parse(y.event.startsAt) - Date.parse(x.event.startsAt));
}

/** Geçmişi ay ay gruplar (sıra korunur): "ARALIK 2026" başlığı ve o aydaki satırlar. */
export function historyByMonth(items: readonly HistoryItem[]): { key: string; label: string; items: HistoryItem[] }[] {
  const out: { key: string; label: string; items: HistoryItem[] }[] = [];
  for (const it of items) {
    const d = new Date(it.event.startsAt);
    const ok = !Number.isNaN(d.getTime());
    const key = ok ? `${d.getFullYear()}-${d.getMonth()}` : '?';
    let g = out[out.length - 1];
    if (!g || g.key !== key) {
      g = { key, label: ok ? `${MONTHS_TR[d.getMonth()].toLocaleUpperCase('tr')} ${d.getFullYear()}` : '', items: [] };
      out.push(g);
    }
    g.items.push(it);
  }
  return out;
}
