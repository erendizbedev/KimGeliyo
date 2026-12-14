import { describe, expect, it } from '@jest/globals';

import { historyByMonth, type HistoryItem } from '@/lib/activity';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';

const item = (id: string, startsAt: string): HistoryItem => ({ event: { id, startsAt } as KimGeliyoEvent, status: 'came' });

describe('historyByMonth', () => {
  it('ardışık aynı aydaki etkinlikleri tek başlık altında toplar, sırayı korur', () => {
    const groups = historyByMonth([item('a', '2026-12-12T18:00:00'), item('b', '2026-12-01T10:00:00'), item('c', '2026-11-20T10:00:00')]);
    expect(groups.map((g) => g.label)).toEqual(['ARALIK 2026', 'KASIM 2026']);
    expect(groups[0].items.map((i) => i.event.id)).toEqual(['a', 'b']);
  });

  it('geçersiz tarihli satıra başlık koymaz', () => {
    expect(historyByMonth([item('x', 'yok')])[0].label).toBe('');
  });
});
