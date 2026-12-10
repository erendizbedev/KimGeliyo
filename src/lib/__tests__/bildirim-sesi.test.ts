import { describe, expect, it } from '@jest/globals';

import appJson from '../../../app.json';

import {
  OLD_REMINDER_CHANNELS,
  REMINDER_CHANNEL,
  REMINDER_SOUND,
  startReminderContent,
} from '@/lib/event-reminders';

describe('"kim, kim" etkinlik bildirim sesi', () => {
  it('bildirim içeriği kim_kim sesini istiyor', () => {
    expect(startReminderContent({ id: 'e1', title: 'Maç' }).sound).toBe(REMINDER_SOUND);
  });

  it('ses dosyası depoda var ve adı Android kaynak adına uygun', () => {
    expect(() => require('../../../assets/sounds/kim_kim.wav')).not.toThrow();
    expect(REMINDER_SOUND).toBe('kim_kim.wav');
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
});
