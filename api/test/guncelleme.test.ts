import { describe, expect, it } from 'vitest';

import { createApp } from '../src/index';
import { createTestDb } from './d1';

/** R2 benzeri bellek içi kova. */
function fakeBucket(files: Record<string, { data: string; contentType?: string }>) {
  return {
    async get(key: string) {
      const f = files[key];
      if (!f) return null;
      const bytes = new TextEncoder().encode(f.data);
      return {
        body: new Response(bytes).body,
        size: bytes.length,
        httpEtag: '"etag1"',
        httpMetadata: f.contentType ? { contentType: f.contentType } : {},
        async json() {
          return JSON.parse(f.data);
        },
      };
    },
  };
}

const ID = '0f3c1d2e-1111-4222-8333-444455556666';
const ozet = {
  id: ID,
  createdAt: '2026-12-16T10:00:00.000Z',
  runtimeVersion: '0.20.0',
  launchAsset: { path: `0.20.0/android/${ID}/bundle.hbc`, hash: 'aGFzaA', key: 'abc123', contentType: 'application/javascript', fileExtension: '.bundle' },
  assets: [{ path: `0.20.0/android/${ID}/assets/def456`, hash: 'aGFzaDI', key: 'def456', contentType: 'image/png', fileExtension: '.png' }],
  extra: { expoClient: { name: 'Kim Geliyo!' } },
};

const bucket = fakeBucket({
  '0.20.0/android/latest.json': { data: JSON.stringify(ozet) },
  [`0.20.0/android/${ID}/bundle.hbc`]: { data: 'JSKOD', contentType: 'application/javascript' },
  [`0.20.0/android/${ID}/assets/def456`]: { data: 'PNG' },
});

const app = createApp();
const env = () => ({ DB: createTestDb().DB, GUNCELLEME: bucket });
const headers = (extra: Record<string, string> = {}) => ({
  'expo-protocol-version': '1',
  'expo-platform': 'android',
  'expo-runtime-version': '0.20.0',
  'expo-channel-name': 'production',
  accept: 'multipart/mixed',
  ...extra,
});

/** multipart/mixed gövdesini parçalara ayırır. */
async function parts(res: Response) {
  const boundary = /boundary=(.+)$/.exec(res.headers.get('content-type') ?? '')![1];
  const text = await res.text();
  const out: Record<string, any> = {};
  for (const chunk of text.split(`--${boundary}`)) {
    const name = /name="([^"]+)"/.exec(chunk)?.[1];
    if (!name) continue;
    out[name] = JSON.parse(chunk.slice(chunk.indexOf('\r\n\r\n') + 4).trim());
  }
  return out;
}

describe('GET /guncelleme/manifest', () => {
  it('son güncellemenin manifestini multipart döner', async () => {
    const res = await app.request('https://api.kimgeliyo.com/guncelleme/manifest', { headers: headers() }, env());
    expect(res.status).toBe(200);
    expect(res.headers.get('expo-protocol-version')).toBe('1');
    expect(res.headers.get('expo-sfv-version')).toBe('0');
    expect(res.headers.get('cache-control')).toBe('private, max-age=0');
    expect(res.headers.get('content-type')).toMatch(/^multipart\/mixed; boundary=/);
    const p = await parts(res);
    expect(p.manifest.id).toBe(ID);
    expect(p.manifest.runtimeVersion).toBe('0.20.0');
    expect(p.manifest.launchAsset).toEqual({
      hash: 'aGFzaA',
      key: 'abc123',
      contentType: 'application/javascript',
      url: `https://api.kimgeliyo.com/guncelleme/varlik/0.20.0/android/${ID}/bundle.hbc`,
    });
    expect(p.manifest.assets[0].fileExtension).toBe('.png');
    expect(p.manifest.extra.expoClient.name).toBe('Kim Geliyo!');
    expect(p.extensions).toEqual({ assetRequestHeaders: {} });
  });

  it('telefon zaten son güncellemedeyse noUpdateAvailable', async () => {
    const res = await app.request('/guncelleme/manifest', { headers: headers({ 'expo-current-update-id': ID.toUpperCase() }) }, env());
    expect(res.status).toBe(200);
    const p = await parts(res);
    expect(p.directive).toEqual({ type: 'noUpdateAvailable' });
    expect(p.manifest).toBeUndefined();
  });

  it('başka sürümde ya da kova yoksa 204', async () => {
    const res = await app.request('/guncelleme/manifest', { headers: headers({ 'expo-runtime-version': '0.19.0' }) }, env());
    expect(res.status).toBe(204);
    expect(res.headers.get('expo-protocol-version')).toBe('1');
    const res2 = await app.request('/guncelleme/manifest', { headers: headers() }, { DB: createTestDb().DB });
    expect(res2.status).toBe(204);
  });

  it('eksik ya da geçersiz başlıkta 400', async () => {
    expect((await app.request('/guncelleme/manifest', { headers: headers({ 'expo-platform': 'web' }) }, env())).status).toBe(400);
    expect((await app.request('/guncelleme/manifest', { headers: headers({ 'expo-runtime-version': '../x' }) }, env())).status).toBe(400);
  });
});

describe('GET /guncelleme/varlik/*', () => {
  it('dosyayı doğru tür ve uzun önbellekle verir', async () => {
    const res = await app.request(`/guncelleme/varlik/0.20.0/android/${ID}/bundle.hbc`, {}, env());
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/javascript');
    expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(await res.text()).toBe('JSKOD');
    const png = await app.request(`/guncelleme/varlik/0.20.0/android/${ID}/assets/def456`, {}, env());
    expect(png.headers.get('content-type')).toBe('application/octet-stream');
  });

  it('olmayan dosya ve latest.json 404', async () => {
    expect((await app.request('/guncelleme/varlik/yok', {}, env())).status).toBe(404);
    expect((await app.request('/guncelleme/varlik/0.20.0/android/latest.json', {}, env())).status).toBe(404);
  });
});
