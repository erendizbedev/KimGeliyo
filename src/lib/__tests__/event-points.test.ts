import { describe, expect, it } from '@jest/globals';

import { badgeMultiplier, organizerPoints, reasonPoints, reasonTier } from '@/lib/event-points';
import { EVENT_REASONS, findReason } from '@/lib/event-reasons';
import { pickLine, storyFor } from '@/lib/event-story';

describe('etkinlik puanı (sunucudaki api/src/stats.ts ile aynı)', () => {
  it('kademeler', () => {
    expect(reasonPoints('okey-partisi')).toBe(10);
    expect(reasonPoints('kahve')).toBe(15);
    expect(reasonPoints('hali-saha')).toBe(20);
    expect(reasonPoints('dugun')).toBe(25);
    expect(reasonTier('bilinmeyen')).toBe('disarida');
  });
  it('her sebep açıkça bir kademede', () => {
    for (const r of EVENT_REASONS) if (r.key !== 'diger') expect([10, 15, 20, 25]).toContain(reasonPoints(r.key));
  });
  it('yeni sebepler ve Premium kilidi', () => {
    expect(findReason('okey-partisi')?.premium).toBe(true);
    expect(findReason('monopoly')?.premium).toBe(true);
    expect(findReason('date')?.premium).toBe(true);
    expect(findReason('gaming')?.premium).toBeUndefined();
  });
  it('rozet çarpanı en yüksek rozetten', () => {
    expect(badgeMultiplier([])).toBe(1);
    expect(badgeMultiplier(['sozune-sadik', 'kesin-gelir'])).toBe(1.5);
    expect(badgeMultiplier(['ortamin-aranani'])).toBe(2);
  });
  it('organizatör puanı ve yoğunluk çarpanı', () => {
    expect(organizerPoints('hali-saha', 9, 10)).toMatchObject({ eventPoints: 20, attendeePoints: 18, rateBonus: 10, densityMultiplier: 2, total: 96 });
    expect(organizerPoints('kahve', 3, 4).total).toBe((15 + 6 + 5) * 1);
    expect(organizerPoints('dugun', 20, 20).total).toBe((25 + 30 + 10) * 3);
    expect(organizerPoints('kahve', 0, 3).total).toBe(0);
  });
  it('hikaye: cenazede yok, aynı kişiye aynı söz', () => {
    expect(storyFor('cenaze')).toBeNull();
    const lines = storyFor('hali-saha')!.lines;
    expect(pickLine(lines, 'u1e1')).toBe(pickLine(lines, 'u1e1'));
    expect(pickLine(lines, 'u1e1', 1)).not.toBe(pickLine(lines, 'u1e1'));
  });
});
