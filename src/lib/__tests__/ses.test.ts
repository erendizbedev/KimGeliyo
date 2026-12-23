import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import appJson from '../../../app.json';

import { OLD_REMINDER_CHANNELS, REMINDER_PROFILES } from '@/lib/event-reminders';
import { SESLER } from '@/lib/ses-katalog';

let mockBitti: ((d: { didJustFinish: boolean }) => void) | null = null;
const mockPlayer = {
  addListener: jest.fn((_ad: string, f: (d: { didJustFinish: boolean }) => void) => {
    mockBitti = f;
    return { remove() {} };
  }),
  seekTo: jest.fn(async (_s: number) => {}),
  play: jest.fn((): void => {}),
  pause: jest.fn((): void => {}),
  remove: jest.fn((): void => {}),
};
const mockCreate = jest.fn((..._a: unknown[]) => mockPlayer);
const mockSetMode = jest.fn(async (..._a: unknown[]) => {});

jest.mock('expo-audio', () => ({
  createAudioPlayer: (...a: unknown[]) => mockCreate(...a),
  setAudioModeAsync: (...a: unknown[]) => mockSetMode(...a),
}));

const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemAsync: async (k: string) => mockStore.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs') as { readdirSync(p: string): string[]; readFileSync(p: string, e: string): string };
const KOK = process.cwd();
const BELGE = fs.readFileSync(`${KOK}/docs/ses/marka-v6/README.md`, 'utf8');

describe('marka ses seti (v6)', () => {
  const bildirimEklentisi = (appJson.expo.plugins as unknown[]).find(
    (p): p is [string, { sounds?: string[]; defaultChannel?: string }] => Array.isArray(p) && p[0] === 'expo-notifications',
  )?.[1];
  const bildirimSesleri = [...new Set([...Object.values(REMINDER_PROFILES).map((p) => p.sound), 'yeni_bildirim.wav'])];

  it('klasörde yalnızca kullanılan sekiz ses var ve hepsi belgede', () => {
    const beklenen = [...Object.keys(SESLER).map((ad) => `${ad}.wav`), ...bildirimSesleri].sort();
    expect(fs.readdirSync(`${KOK}/assets/sounds`).sort()).toEqual(beklenen);
    expect(beklenen).toHaveLength(8);
    for (const ad of beklenen) {
      expect(BELGE).toContain(ad.replace('.wav', ''));
      expect(ad).toMatch(/^[a-z][a-z0-9_]*\.wav$/);
    }
  });

  it('app.json tam olarak bildirim seslerini paketliyor', () => {
    expect([...(bildirimEklentisi?.sounds ?? [])].sort()).toEqual(bildirimSesleri.map((s) => `./assets/sounds/${s}`).sort());
  });

  it('bildirim sesleri kaynak küçültmeden korunuyor (yoksa APK\'dan silinir)', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const yapi = require('../../../app.config.js') as { bildirimSesleri(c: unknown): string[]; korumaXml(s: string[]): string };
    const adlar = yapi.bildirimSesleri(appJson.expo);
    expect(adlar.map((a) => `${a}.wav`).sort()).toEqual([...bildirimSesleri].sort());
    for (const ad of adlar) expect(yapi.korumaXml(adlar)).toContain(`@raw/${ad}`);
  });

  it('push kanalı app.json varsayılan kanalıyla aynı ve eskisinden farklı', () => {
    const kaynak = fs.readFileSync(`${KOK}/src/lib/push-native.ts`, 'utf8');
    expect(kaynak).toContain(`PUSH_CHANNEL = '${bildirimEklentisi?.defaultChannel}'`);
    expect(bildirimEklentisi?.defaultChannel).not.toBe('sosyal-v1');
    expect(bildirimEklentisi?.defaultChannel).not.toBe('sosyal-v2');
  });

  it('hatırlatma kanalları benzersiz ve silinecekler listesinde değil', () => {
    const kanallar = Object.values(REMINDER_PROFILES).map((p) => p.channel);
    expect(new Set(kanallar).size).toBe(kanallar.length);
    for (const k of kanallar) expect(OLD_REMINDER_CHANNELS as readonly string[]).not.toContain(k);
  });
});

describe('sesCal', () => {
  type SesModulu = typeof import('@/lib/ses');
  type TercihModulu = typeof import('@/lib/ses-tercih');
  let ses: SesModulu;
  let tercih: TercihModulu;

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    mockStore.clear();
    mockPlayer.seekTo.mockImplementation(async () => {});
    mockCreate.mockImplementation(() => mockPlayer);
    mockBitti = null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    ses = require('@/lib/ses');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    tercih = require('@/lib/ses-tercih');
  });

  const sakinles = async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  };

  it('ilk çalışta sarma yok, hemen çalar; üst üste basınca önce durur ve sarılır, sonra bir kez çalar', async () => {
    expect(mockCreate).not.toHaveBeenCalled();
    ses.sesCal('geliyorum');
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);
    expect(mockPlayer.seekTo).not.toHaveBeenCalled();
    ses.sesCal('geliyorum');
    ses.sesCal('geliyorum');
    expect(mockPlayer.pause).toHaveBeenCalled();
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);
    await sakinles();
    expect(mockPlayer.play).toHaveBeenCalledTimes(2);
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('ses bitince başa sarılıp hazır bekler: sonraki çalış sarma beklemez', async () => {
    ses.sesCal('oldu');
    mockBitti?.({ didJustFinish: true });
    await sakinles();
    expect(mockPlayer.seekTo).toHaveBeenCalledTimes(1);
    ses.sesCal('oldu');
    expect(mockPlayer.play).toHaveBeenCalledTimes(2);
    expect(mockPlayer.seekTo).toHaveBeenCalledTimes(1);
  });

  it('geç gelen bitiş haberi yeni istenen sesi susturmaz', async () => {
    ses.sesCal('oldu');
    ses.sesCal('oldu');
    mockBitti?.({ didJustFinish: true });
    await sakinles();
    expect(mockPlayer.play).toHaveBeenCalledTimes(2);
  });

  it('sesleriHazirla: bütün sesler dokunmadan hazırlanır, hiçbiri çalmaz; sonra yeni oynatıcı açılmaz', () => {
    jest.useFakeTimers();
    try {
      ses.sesleriHazirla();
      jest.runAllTimers();
    } finally {
      jest.useRealTimers();
    }
    const adet = Object.keys(SESLER).length;
    expect(mockCreate).toHaveBeenCalledTimes(adet);
    expect(mockPlayer.play).not.toHaveBeenCalled();
    for (let i = 0; i < 20; i++) ses.sesCal(i % 2 ? 'oldu' : 'dugme_tok');
    expect(mockCreate).toHaveBeenCalledTimes(adet);
  });

  it('sessiz modda çalma kapalı ve diğer uygulamalarla karışır', () => {
    ses.sesCal('olmadi');
    expect(mockSetMode).toHaveBeenCalledWith(expect.objectContaining({ playsInSilentMode: false }));
  });

  it('"Uygulama sesleri" kapalıyken hiçbir ses çalmaz (giriş dahil), açılınca çalar', async () => {
    await tercih.uygulamaSesleriniAyarla(false);
    ses.sesCal('geliyorum');
    ses.sesCal('oldu');
    expect(mockPlayer.play).not.toHaveBeenCalled();
    await tercih.uygulamaSesleriniAyarla(true);
    ses.sesCal('dugme_tok');
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);
  });

  it('giriş sesi hesabın ses ayarı okunmadan çalmaz: kapalıysa susar, açıksa ya da okunamazsa bir kez çalar', async () => {
    const giris = async (oku: () => Promise<boolean>) => {
      mockPlayer.play.mockClear();
      tercih.sesTercihKaynaginiAyarla({ oku, yaz: async (v) => v });
      void tercih.sesTercihiniYukle();
      ses.sesCal('oldu');
      expect(mockPlayer.play).not.toHaveBeenCalled();
      await sakinles();
      return mockPlayer.play.mock.calls.length;
    };
    expect(await giris(async () => false)).toBe(0);
    expect(await giris(async () => true)).toBe(1);
    expect(await giris(async () => Promise.reject(new Error('internet yok')))).toBe(1);
  });

  it('ses ayarı geç okunursa giriş sesi sonradan çalmaz', async () => {
    let cevapla: (v: boolean) => void = () => {};
    tercih.sesTercihKaynaginiAyarla({ oku: () => new Promise((r) => (cevapla = r)), yaz: async (v) => v });
    const saat = jest.spyOn(Date, 'now').mockReturnValue(1000);
    try {
      ses.sesCal('oldu');
      saat.mockReturnValue(5000);
      cevapla(true);
      await sakinles();
    } finally {
      saat.mockRestore();
    }
    expect(mockPlayer.play).not.toHaveBeenCalled();
  });

  it('tercih sunucuda: oturum açılınca okunur; oturum yoksa ve kapanınca varsayılan açık', async () => {
    expect(tercih.uygulamaSesleriAcikMi()).toBe(true);
    const yazilan: boolean[] = [];
    tercih.sesTercihKaynaginiAyarla({ oku: async () => false, yaz: async (v) => (yazilan.push(v), v) });
    await tercih.sesTercihiniYukle();
    expect(tercih.uygulamaSesleriAcikMi()).toBe(false);
    expect(await tercih.uygulamaSesleriniAyarla(true)).toBe(true);
    expect(yazilan).toEqual([true]);
    expect(tercih.uygulamaSesleriAcikMi()).toBe(true);
    tercih.sesTercihKaynaginiAyarla({ oku: async () => false, yaz: async (v) => v });
    await tercih.sesTercihiniYukle();
    tercih.sesTercihKaynaginiAyarla(null);
    expect(tercih.uygulamaSesleriAcikMi()).toBe(true);
    expect(mockStore.size).toBe(0);
  });

  it('sunucuya yazılamazsa eski değere döner; okunamazsa açık kalır ve tekrar denenir', async () => {
    const gorulen: boolean[] = [];
    tercih.sesTercihineAboneOl((v) => gorulen.push(v));
    let okuma = 0;
    tercih.sesTercihKaynaginiAyarla({
      oku: async () => {
        okuma++;
        throw new Error('internet yok');
      },
      yaz: async () => {
        throw new Error('internet yok');
      },
    });
    await tercih.sesTercihiniYukle();
    await tercih.sesTercihiniYukle();
    expect(okuma).toBe(2);
    expect(tercih.uygulamaSesleriAcikMi()).toBe(true);
    expect(await tercih.uygulamaSesleriniAyarla(false)).toBe(false);
    expect(tercih.uygulamaSesleriAcikMi()).toBe(true);
    // Önce hemen kapandı, sonra eski değere döndü.
    expect(gorulen).toEqual([false, true]);
  });

  it('hiçbir hata dışarı sızmaz', () => {
    mockCreate.mockImplementation(() => {
      throw new Error('ses yok');
    });
    expect(() => ses.sesCal('oldu')).not.toThrow();
    mockCreate.mockImplementation(() => mockPlayer);
    mockPlayer.seekTo.mockImplementation(async () => {
      throw new Error('seek');
    });
    mockPlayer.play.mockImplementation(() => {
      throw new Error('play');
    });
    expect(() => ses.sesCal('gelemem')).not.toThrow();
    mockPlayer.play.mockImplementation(() => {});
  });

  it('aynı anda tek ses: yeni ses eskisini durdurur', () => {
    ses.sesCal('dugme_tok');
    ses.sesCal('oldu');
    expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
  });
});
