import { describe, expect, it, jest } from '@jest/globals';

import { createHataRaporcu, kurHataYakalayici, RAPOR_SINIRI, type HataRaporuDeps } from '@/lib/hata-raporu';

function kur(over: Partial<HataRaporuDeps> = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchMock = jest.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(null, { status: 204 });
  });
  const r = createHataRaporcu({
    baseUrl: 'https://api.ornek.com/',
    fetch: fetchMock as unknown as typeof fetch,
    getToken: async () => 'jeton123',
    appVersion: '0.20.0',
    platform: 'android',
    osVersion: '14',
    enabled: true,
    ...over,
  });
  return { r, calls, fetchMock };
}

describe('hata raporu', () => {
  it('raporu gövde ve oturum anahtarıyla gönderir', async () => {
    const { r, calls } = kur();
    r.setEkran('/ana-sayfa');
    await r.report(new TypeError('x tanımsız'), { fatal: true });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.ornek.com/hata');
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer jeton123');
    const body = JSON.parse(calls[0].init.body as string);
    expect(body).toMatchObject({ kind: 'fatal', message: 'TypeError: x tanımsız', screen: '/ana-sayfa', app_version: '0.20.0', platform: 'android' });
    expect(typeof body.stack).toBe('string');
  });

  it('aynı hatayı bir kez gönderir, oturumda en çok sınır kadar', async () => {
    const { r, calls } = kur();
    await r.report(new Error('aynı'));
    await r.report(new Error('aynı'));
    expect(calls).toHaveLength(1);
    for (let i = 0; i < RAPOR_SINIRI + 5; i++) await r.report(new Error(`hata ${i}`));
    expect(calls).toHaveLength(RAPOR_SINIRI);
  });

  it('asla hata fırlatmaz; kapalıysa göndermez', async () => {
    const { r } = kur({ fetch: (async () => { throw new Error('ağ yok'); }) as unknown as typeof fetch, getToken: async () => { throw new Error('depo'); } });
    await expect(r.report('düz metin')).resolves.toBeUndefined();
    const kapali = kur({ enabled: false });
    await kapali.r.report(new Error('a'));
    expect(kapali.calls).toHaveLength(0);
  });

  it('genel yakalayıcı: önce rapor, sonra eski yakalayıcı', async () => {
    let handler: (e: unknown, f?: boolean) => void = () => {};
    const onceki = jest.fn();
    const eu = { getGlobalHandler: () => onceki, setGlobalHandler: (h: typeof handler) => { handler = h; } };
    const rapor = jest.fn(async (_e: unknown, _o?: unknown) => {});
    kurHataYakalayici(eu, rapor);
    const e = new Error('çöktü');
    handler(e, true);
    expect(rapor).toHaveBeenCalledWith(e, { fatal: true });
    await Promise.resolve();
    await Promise.resolve();
    expect(onceki).toHaveBeenCalledTimes(1);
    expect(onceki).toHaveBeenCalledWith(e, true);
    handler(new Error('hafif'), false);
    expect(onceki).toHaveBeenCalledTimes(2);
  });
});
