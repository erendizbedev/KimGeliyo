import { describe, expect, it } from '@jest/globals';

import { cancelAllReminders, hatirlatmasiEksikler, isReminderId, REMINDER_KINDS, reminderIdFor, type ScheduledNotificationsApi } from '@/lib/event-reminders';

function fakeApi(ids: string[], failing: string[] = []) {
  const cancelled: string[] = [];
  const api: ScheduledNotificationsApi = {
    getAllScheduledNotificationsAsync: async () => ids.map((identifier) => ({ identifier })),
    cancelScheduledNotificationAsync: async (id) => {
      if (failing.includes(id)) throw new Error('iptal edilemedi');
      cancelled.push(id);
    },
  };
  return { api, cancelled };
}

describe('çıkışta etkinlik hatırlatmalarının temizlenmesi', () => {
  it('her hatırlatma türünün kimliği tanınır, başka bildirim tanınmaz', () => {
    for (const kind of REMINDER_KINDS) expect(isReminderId(reminderIdFor(kind, 'e1'))).toBe(true);
    expect(isReminderId('baska-bildirim')).toBe(false);
    expect(isReminderId('etkinlik')).toBe(false);
  });

  it('bütün etkinlik hatırlatmalarını kaldırır, diğer bildirimlere dokunmaz', async () => {
    const own = [...REMINDER_KINDS.map((k) => reminderIdFor(k, 'e1')), reminderIdFor('start', 'e2')];
    const { api, cancelled } = fakeApi([...own, 'baska-bildirim']);
    await cancelAllReminders(api);
    expect(cancelled.sort()).toEqual([...own].sort());
  });

  it('yeniden girişte yalnız hatırlatması kurulu olmayan etkinlikler bulunur', () => {
    const kurulu = [{ identifier: reminderIdFor('start', 'e1') }, { identifier: 'baska-bildirim' }];
    expect(hatirlatmasiEksikler([{ id: 'e1' }, { id: 'e2' }], kurulu)).toEqual([{ id: 'e2' }]);
  });

  it('biri kaldırılamazsa diğerleri yine kalkar', async () => {
    const a = reminderIdFor('day', 'e1');
    const b = reminderIdFor('start', 'e1');
    const { api, cancelled } = fakeApi([a, b], [a]);
    await expect(cancelAllReminders(api)).resolves.toBeUndefined();
    expect(cancelled).toEqual([b]);
  });

  it('zamanlanmış bildirim yoksa bir şey yapmaz', async () => {
    const { api, cancelled } = fakeApi([]);
    await cancelAllReminders(api);
    expect(cancelled).toEqual([]);
  });
});
