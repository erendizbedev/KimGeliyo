import { describe, expect, it } from '@jest/globals';

import { BILDIRIM_KARTI_KEY, clearStaleData, ERISILEBILIRLIK_KEY, notifySessionExpired, onSessionExpired, staleKeys, TOKEN_KEY } from '@/lib/session-store';
import { memoryStore } from './yardimci/sahte-sunucu';

const OLD_KEYS = [
  'kimgeliyo.local.accounts',
  'kimgeliyo.local.session',
  'kimgeliyo.events',
  'kimgeliyo.demo-friends',
  'kimgeliyo.following.u1',
  'kimgeliyo.premium.u1',
  'kimgeliyo.profile-cache',
  'kimgeliyo.ses.uygulama',
];

describe('telefonda yalnızca oturum anahtarı', () => {
  it('anahtar adı eski sürümlerle aynı (güncellemede oturum kapanmaz)', () => {
    expect(TOKEN_KEY).toBe('kimgeliyo.remote.token');
  });
  it('oturum anahtarı dışındaki her şey eski veri sayılır', () => {
    expect(staleKeys([TOKEN_KEY, ...OLD_KEYS])).toEqual(OLD_KEYS);
    expect(staleKeys([TOKEN_KEY])).toEqual([]);
  });
  it('açılışta eski kayıtlar ve dosyalar silinir, anahtar kalır', async () => {
    const store = memoryStore();
    for (const k of OLD_KEYS) store.data.set(k, 'x');
    let files = 0;
    const removed = await clearStaleData({ store, allKeys: async () => [...store.data.keys()], removeFiles: async () => void files++ });
    expect(removed).toBe(OLD_KEYS.length);
    expect([...store.data.keys()]).toEqual([TOKEN_KEY]);
    expect(files).toBe(1);
    // İkinci açılışta silinecek bir şey yok.
    expect(await clearStaleData({ store, allKeys: async () => [...store.data.keys()] })).toBe(0);
  });
  it('erişilebilirlik tercihi ve bildirim kartı açılış temizliğinde silinmez', async () => {
    expect(ERISILEBILIRLIK_KEY).toBe('kimgeliyo.erisilebilirlik');
    expect(staleKeys([TOKEN_KEY, BILDIRIM_KARTI_KEY, ERISILEBILIRLIK_KEY, ...OLD_KEYS])).toEqual(OLD_KEYS);
    const store = memoryStore();
    store.data.set(ERISILEBILIRLIK_KEY, '{"yaziBoyutu":"buyuk","yuksekKontrast":true}');
    store.data.set(BILDIRIM_KARTI_KEY, '1');
    for (const k of OLD_KEYS) store.data.set(k, 'x');
    await clearStaleData({ store, allKeys: async () => [...store.data.keys()] });
    expect([...store.data.keys()].sort()).toEqual([BILDIRIM_KARTI_KEY, ERISILEBILIRLIK_KEY, TOKEN_KEY].sort());
  });
  it('temizlik hatası uygulamayı durdurmaz', async () => {
    const store = memoryStore();
    store.data.set('kimgeliyo.events', 'x');
    store.data.set('kimgeliyo.demo-friends', 'x');
    const bad = { ...store, removeItem: async (k: string) => (k === 'kimgeliyo.events' ? Promise.reject(new Error('kilitli')) : store.removeItem(k)) };
    expect(await clearStaleData({ store: bad, allKeys: async () => [...store.data.keys()], removeFiles: async () => Promise.reject(new Error('x')) })).toBe(1);
    expect(await clearStaleData({ store, allKeys: async () => Promise.reject(new Error('okunamadı')) })).toBe(0);
  });
  it('oturum düştü haberi dinleyicilere gider; abonelik bırakılabilir', () => {
    let n = 0;
    const off = onSessionExpired(() => n++);
    notifySessionExpired();
    off();
    notifySessionExpired();
    expect(n).toBe(1);
  });
});
