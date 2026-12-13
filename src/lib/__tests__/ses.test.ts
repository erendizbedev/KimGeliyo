import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import appJson from '../../../app.json';

import { REMINDER_PROFILES } from '@/lib/event-reminders';
import { MARKA_SESLERI, SESLER, UYGULAMA_ICI_SESLER, sesGrubu, type SesAdi } from '@/lib/ses-katalog';

const mockPlayer = { seekTo: jest.fn(async (_s: number) => {}), play: jest.fn((): void => {}), pause: jest.fn((): void => {}), remove: jest.fn((): void => {}) };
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
const fs = require('fs') as { readdirSync(p: string): string[]; readFileSync(p: string, e: string): string; existsSync(p: string): boolean };
const KOK = process.cwd();
const SES_DIZINI = `${KOK}/assets/sounds`;
// Envanter: v2 belgesi ve earshot (v3) belgesi birlikte.
const README =
  fs.readFileSync(`${KOK}/docs/ses/ses-sistemi-v2/README.md`, 'utf8') +
  fs.readFileSync(`${KOK}/docs/ses/earshot-v1/README.md`, 'utf8');

describe('ses kataloğu (v2)', () => {
  const adlar = Object.keys(SESLER) as SesAdi[];

  it('her ses adı için dosya assets/sounds içinde var ve v2 envanterinde (tik-tik/kapı zili hariç)', () => {
    const dosyalar = fs.readdirSync(SES_DIZINI);
    const istisna = new Set<string>(['tik_tik', 'kapi_zili']);
    for (const ad of adlar) {
      if (istisna.has(ad)) continue;
      expect(dosyalar).toContain(`${ad}.wav`);
      expect(README).toContain(`| ${ad} |`);
    }
    expect(dosyalar).toContain('tik-tik.wav');
    expect(dosyalar).toContain('kapi-zili.mp3');
  });

  it('bağlanan her ses eşlemede ve grupları doğru', () => {
    for (const ad of Object.keys(UYGULAMA_ICI_SESLER)) expect(sesGrubu(ad as SesAdi)).toBe('uygulama-ici');
    for (const ad of Object.keys(MARKA_SESLERI)) expect(sesGrubu(ad as SesAdi)).toBe('marka');
  });

  it('bildirim sesleri dosya olarak var, app.json kayıtlı ve hatırlatma profillerinde kullanılıyor', () => {
    const plugin = (appJson.expo.plugins as unknown[]).find(
      (p): p is [string, { sounds?: string[] }] => Array.isArray(p) && p[0] === 'expo-notifications',
    );
    const kayitli = plugin?.[1].sounds ?? [];
    const bildirimler = ['davet_geldi', 'yanit_geliyor', 'yanit_gelmiyor', 'hatirlat_1_gun', 'hatirlat_1_saat', 'hatirlat_yaklasti', 'etkinlik_kapandi', 'yorum_geldi'];
    for (const ad of bildirimler) {
      expect(fs.existsSync(`${SES_DIZINI}/${ad}.wav`)).toBe(true);
      expect(kayitli).toContain(`./assets/sounds/${ad}.wav`);
    }
    for (const p of Object.values(REMINDER_PROFILES)) expect(kayitli).toContain(`./assets/sounds/${p.sound}`);
  });

  it('hatırlatma kanalları benzersiz', () => {
    const kanallar = Object.values(REMINDER_PROFILES).map((p) => p.channel);
    expect(new Set(kanallar).size).toBe(kanallar.length);
  });

  it('v1 dosyaları assets/sounds içinde kalmadı', () => {
    const v1 = ['geliyor_isaret.wav', 'tepki_kalp.wav', 'giris_kapi_zili.mp3', 'premium_hosgeldin.mp3', 'sil_onay.wav'];
    const dosyalar = fs.readdirSync(SES_DIZINI);
    for (const f of v1) expect(dosyalar).not.toContain(f);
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
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    ses = require('@/lib/ses');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    tercih = require('@/lib/ses-tercih');
  });

  it('çalar: oynatıcı tembel yaratılır, tekrar çağrıda baştan çalar', () => {
    expect(mockCreate).not.toHaveBeenCalled();
    ses.sesCal('tepki');
    ses.sesCal('tepki');
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockPlayer.seekTo).toHaveBeenCalledWith(0);
    expect(mockPlayer.play).toHaveBeenCalledTimes(2);
  });

  it('sessiz modda çalma kapalı ve diğer uygulamalarla karışır', () => {
    ses.sesCal('hata');
    expect(mockSetMode).toHaveBeenCalledWith(expect.objectContaining({ playsInSilentMode: false }));
  });

  it('"Uygulama sesleri" kapalıyken uygulama içi sesler çalmaz, marka sesi çalar', async () => {
    await tercih.uygulamaSesleriniAyarla(false);
    ses.sesCal('tepki');
    ses.sesCal('tik_tik');
    expect(mockPlayer.play).not.toHaveBeenCalled();
    ses.sesCal('giris_basarili');
    expect(mockPlayer.play).toHaveBeenCalledTimes(1);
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
    expect(() => ses.sesCal('puan_artti')).not.toThrow();
    mockCreate.mockImplementation(() => mockPlayer);
    mockPlayer.seekTo.mockImplementation(async () => {
      throw new Error('seek');
    });
    mockPlayer.play.mockImplementation(() => {
      throw new Error('play');
    });
    expect(() => ses.sesCal('puan_dustu')).not.toThrow();
    mockPlayer.play.mockImplementation(() => {});
  });

  it('açılış sesi süreç başına bir kez; giriş sesi öncesi atlanabilir', () => {
    ses.acilisSesiniAtla();
    ses.acilisSesiniCal();
    expect(mockPlayer.play).not.toHaveBeenCalled();
  });

  it('marka sesleri çakışmaz: yeni marka sesi eskisini durdurur', () => {
    ses.acilisSesiniCal();
    ses.sesCal('giris_basarili');
    expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
  });
});
