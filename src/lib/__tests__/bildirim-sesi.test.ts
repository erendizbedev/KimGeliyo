import { describe, expect, it } from '@jest/globals';

import appJson from '../../../app.json';

import {
  eskiKanalliVarMi,
  OLD_REMINDER_CHANNELS,
  REMINDER_CHANNEL,
  REMINDER_SOUND,
  startReminderContent,
} from '@/lib/event-reminders';

describe('"kim, kim" etkinlik bildirim sesi', () => {
  it('bildirim içeriği kim_geliyor sesini istiyor', () => {
    expect(startReminderContent({ id: 'e1', title: 'Maç' }).sound).toBe(REMINDER_SOUND);
  });

  it('ses dosyası depoda var ve adı Android kaynak adına uygun', () => {
    expect(() => require('../../../assets/sounds/kim_geliyor.wav')).not.toThrow();
    expect(REMINDER_SOUND).toBe('kim_geliyor.wav');
    expect(REMINDER_SOUND.replace(/\.wav$/, '')).toMatch(/^[a-z][a-z0-9_]*$/);
  });

  it('app.json expo-notifications eklentisi sesi pakete ekliyor', () => {
    const plugin = (appJson.expo.plugins as unknown[]).find(
      (p): p is [string, { sounds?: string[] }] => Array.isArray(p) && p[0] === 'expo-notifications',
    );
    expect(plugin?.[1].sounds).toContain(`./assets/sounds/${REMINDER_SOUND}`);
  });

  it('yeni kanal kimliği eski kanaldan farklı (Android kanal sesini sonradan değiştirmez)', () => {
    expect(OLD_REMINDER_CHANNELS as readonly string[]).not.toContain(REMINDER_CHANNEL);
  });

  it('önceki kanallar silinecekler listesinde', () => {
    for (const k of ['etkinlik-kimkim', 'etkinlik-kimkim-2', 'hatirlatma-v4-1-gun', 'hatirlatma-v4-1-saat', 'hatirlatma-v4-yaklasti', 'hatirlatma-v5-1-gun', 'hatirlatma-v5-1-saat', 'hatirlatma-v5-yaklasti'])
      expect(OLD_REMINDER_CHANNELS as readonly string[]).toContain(k);
  });

  it('eski kanala kurulmuş hatırlatmayı tanır, yeniyi ve başka bildirimi taşımaz', () => {
    const b = (identifier: string, channelId?: string) => ({ identifier, trigger: channelId ? { type: 'date', channelId } : null });
    expect(eskiKanalliVarMi([b('etkinlik-1-gun-e1', 'hatirlatma-v5-1-gun')])).toBe(true);
    expect(eskiKanalliVarMi([b('etkinlik-basladi-e1', REMINDER_CHANNEL), b('baska', 'etkinlik-kimkim-2'), b('etkinlik-basladi-e2')])).toBe(false);
  });
});
