import { describe, expect, it } from '@jest/globals';

import { ICONS } from '@/components/kimgeliyo/icon-data';
import { GONDERIM_ACIK, KONULAR, MESAJ_EN_AZ, MESAJ_EN_COK, cihazMetni, geriBildirimGonder, geriBildirimOlustur, onayMetni, konuBul, mesajHatasi } from '@/lib/iletisim';

describe('Bize ulaşın', () => {
  it('4 konu var: Hata, Eksik özellik, Fikir, Diğer; ikonları tanımlı', () => {
    expect(KONULAR.map((k) => k.baslik)).toEqual(['Hata', 'Eksik özellik', 'Fikir', 'Diğer']);
    for (const k of KONULAR) expect(k.ikon in ICONS).toBe(true);
    expect(konuBul('fikir')?.baslik).toBe('Fikir');
    expect(konuBul('yok')).toBeUndefined();
  });

  it('mesaj uzunluğu denetlenir', () => {
    expect(mesajHatasi('kısa')).not.toBeNull();
    expect(mesajHatasi('   ' + 'a'.repeat(MESAJ_EN_AZ - 1) + '   ')).not.toBeNull();
    expect(mesajHatasi('a'.repeat(MESAJ_EN_AZ))).toBeNull();
    expect(mesajHatasi('a'.repeat(MESAJ_EN_COK + 1))).not.toBeNull();
  });

  it('geri bildirim kaydı cihaz bilgisini taşır, mesajı kırpar', () => {
    const cihaz = { platform: 'Android', surum: '34', uygulama: '0.9.0' };
    const g = geriBildirimOlustur({ konu: 'hata', mesaj: '  Uygulama kapandı.  ', kullanici: '@fambo', cihaz, simdi: new Date('2026-12-11T10:00:00Z') });
    expect(g.mesaj).toBe('Uygulama kapandı.');
    expect(g.tarih).toBe('2026-12-11T10:00:00.000Z');
    expect(g.ekranGoruntusu).toBeUndefined();
    expect(cihazMetni(cihaz)).toBe('Android 34 · KimGeliyo? v0.9.0');
  });

  it('gönderim açık', () => {
    expect(GONDERIM_ACIK).toBe(true);
  });

  const g = { konu: 'fikir' as const, mesaj: '  Doğum günü hatırlatması  ', platform: 'android', osVersion: '34', appVersion: '0.22.0' };
  const yanit = (status: number) => (async () => ({ ok: status < 300, status }) as Response) as unknown as typeof fetch;

  it('geri bildirimi oturum anahtarıyla /geri-bildirim adresine gönderir', async () => {
    const cagri: { url?: string; init?: RequestInit } = {};
    const f = (async (url: string, init: RequestInit) => {
      cagri.url = url;
      cagri.init = init;
      return { ok: true, status: 204 } as Response;
    }) as unknown as typeof fetch;
    expect(await geriBildirimGonder({ baseUrl: 'https://api.ornek/', fetch: f, getToken: async () => 'tok' }, g)).toBeNull();
    expect(cagri.url).toBe('https://api.ornek/geri-bildirim');
    expect((cagri.init?.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    expect(JSON.parse(cagri.init?.body as string)).toMatchObject({ konu: 'fikir', mesaj: 'Doğum günü hatırlatması', platform: 'android' });
  });

  it('oturum yoksa, sınır aşılınca ya da bağlantı yoksa hata metni döner', async () => {
    expect(await geriBildirimGonder({ baseUrl: 'x', fetch: yanit(204), getToken: async () => null }, g)).toMatch(/giriş/);
    expect(await geriBildirimGonder({ baseUrl: 'x', fetch: yanit(429), getToken: async () => 't' }, g)).toMatch(/yarın/);
    expect(await geriBildirimGonder({ baseUrl: 'x', fetch: yanit(500), getToken: async () => 't' }, g)).toMatch(/gönderilemedi/);
    const kopuk = (async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    expect(await geriBildirimGonder({ baseUrl: 'x', fetch: kopuk, getToken: async () => 't' }, g)).toMatch(/Bağlantı/);
  });

  it('bağlantı donarsa süre dolunca isteği keser ve uyarır', async () => {
    const donuk = ((_u: string, init: RequestInit) =>
      new Promise((_, red) => init.signal?.addEventListener('abort', () => red(new Error('Aborted'))))) as unknown as typeof fetch;
    expect(await geriBildirimGonder({ baseUrl: 'x', fetch: donuk, getToken: async () => 't', timeoutMs: 10 }, g)).toMatch(/cevap gelmedi/);
  });

  it('eki gövdeye koyar, ek reddedilirse anlaşılır uyarı verir', async () => {
    let govde = '';
    const f = (async (_u: string, init: RequestInit) => {
      govde = init.body as string;
      return { ok: false, status: 400 } as Response;
    }) as unknown as typeof fetch;
    expect(await geriBildirimGonder({ baseUrl: 'x', fetch: f, getToken: async () => 't' }, { ...g, ek: 'QUJD' })).toMatch(/Ekran görüntüsü/);
    expect(JSON.parse(govde).ek).toBe('QUJD');
  });

  it('onay cümlesi konuyu ve eki söyler', () => {
    expect(onayMetni('hata', true)).toBe('Hata mesajın ve ekran görüntün bize ulaştı. Teşekkürler!');
    expect(onayMetni('fikir', false)).toBe('Fikir mesajın bize ulaştı. Teşekkürler!');
  });
});
