import { Hono } from 'hono';

import { originOf, type Env } from './auth';

/**
 * Kendi barındırdığımız Expo Updates sunucusu (expo-updates protokolü v1, kod imzası yok).
 * Güncelleme dosyaları R2'de (bağlama GUNCELLEME, kova kimgeliyo-guncelleme):
 *   <runtimeVersion>/<platform>/latest.json   → yayındaki güncellemenin özeti (scripts/ota-yayinla.mjs yazar)
 *   <runtimeVersion>/<platform>/<id>/...       → paket ve varlık dosyaları
 * Ayrıntı: API.md 11.
 */

export type GuncellemeVarlik = {
  /** R2 anahtarı (kovadaki tam yol). */
  path: string;
  /** base64url SHA-256. */
  hash: string;
  /** md5 (hex); uygulamanın varlığı tanıdığı anahtar. */
  key: string;
  contentType: string;
  fileExtension?: string;
};

export type GuncellemeOzeti = {
  id: string;
  createdAt: string;
  runtimeVersion: string;
  launchAsset: GuncellemeVarlik;
  assets: GuncellemeVarlik[];
  metadata?: Record<string, string>;
  extra?: Record<string, unknown>;
};

const PLATFORMS = ['android', 'ios'];
const RUNTIME_RE = /^[0-9A-Za-z._-]{1,64}$/;

const CONTENT_TYPES: Record<string, string> = {
  hbc: 'application/javascript',
  bundle: 'application/javascript',
  js: 'application/javascript',
  json: 'application/json',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ttf: 'font/ttf',
  otf: 'font/otf',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
};

export function contentTypeFor(key: string, stored?: string): string {
  if (stored) return stored;
  const ext = /\.([A-Za-z0-9]+)$/.exec(key)?.[1]?.toLowerCase() ?? '';
  return CONTENT_TYPES[ext] ?? 'application/octet-stream';
}

const protocolHeaders = (protocol: number) => ({
  'expo-protocol-version': String(protocol),
  'expo-sfv-version': '0',
  'cache-control': 'private, max-age=0',
});

function multipart(parts: { name: string; body: unknown }[]): { body: string; boundary: string } {
  const boundary = `kimgeliyo-${crypto.randomUUID()}`;
  let body = '';
  for (const p of parts) {
    body += `--${boundary}\r\ncontent-disposition: form-data; name="${p.name}"\r\ncontent-type: application/json; charset=utf-8\r\n\r\n`;
    body += `${JSON.stringify(p.body)}\r\n`;
  }
  body += `--${boundary}--\r\n`;
  return { body, boundary };
}

const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

function isOzet(v: unknown): v is GuncellemeOzeti {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  const asset = (a: unknown) =>
    !!a && typeof a === 'object' && ['path', 'hash', 'key', 'contentType'].every((k) => typeof (a as Record<string, unknown>)[k] === 'string');
  return (
    typeof o.id === 'string' &&
    typeof o.createdAt === 'string' &&
    asset(o.launchAsset) &&
    Array.isArray(o.assets) &&
    o.assets.every(asset)
  );
}

export function guncellemeRoutes() {
  const r = new Hono<{ Bindings: Env }>();

  r.get('/manifest', async (c) => {
    const protocol = c.req.header('expo-protocol-version') === '1' ? 1 : 0;
    const platform = c.req.header('expo-platform') ?? '';
    const runtime = c.req.header('expo-runtime-version') ?? '';
    if (!PLATFORMS.includes(platform)) return c.json({ error: 'invalid_platform' }, 400);
    if (!RUNTIME_RE.test(runtime)) return c.json({ error: 'invalid_runtime_version' }, 400);

    const none = () => new Response(null, { status: 204, headers: protocolHeaders(protocol) });
    const bucket = c.env.GUNCELLEME;
    if (!bucket) return none();
    const obj = await bucket.get(`${runtime}/${platform}/latest.json`);
    if (!obj) return none();
    let ozet: unknown;
    try {
      ozet = await obj.json();
    } catch {
      ozet = null;
    }
    if (!isOzet(ozet)) {
      console.error('guncelleme: bozuk latest.json', runtime, platform);
      return none();
    }

    // Telefon zaten bu güncellemedeyse: v1'de "güncelleme yok" yönergesi, v0'da boş yanıt.
    if (c.req.header('expo-current-update-id')?.toLowerCase() === ozet.id.toLowerCase()) {
      if (protocol === 0) return none();
      const { body, boundary } = multipart([{ name: 'directive', body: { type: 'noUpdateAvailable' } }]);
      return new Response(body, {
        status: 200,
        headers: { ...protocolHeaders(protocol), 'content-type': `multipart/mixed; boundary=${boundary}` },
      });
    }

    const base = `${originOf(c)}/guncelleme/varlik/`;
    const toAsset = (a: GuncellemeVarlik, launch: boolean) => ({
      hash: a.hash,
      key: a.key,
      contentType: a.contentType,
      ...(launch || !a.fileExtension ? {} : { fileExtension: a.fileExtension }),
      url: base + encodePath(a.path),
    });
    const manifest = {
      id: ozet.id,
      createdAt: ozet.createdAt,
      runtimeVersion: runtime,
      launchAsset: toAsset(ozet.launchAsset, true),
      assets: ozet.assets.map((a) => toAsset(a, false)),
      metadata: ozet.metadata ?? {},
      extra: ozet.extra ?? {},
    };
    const { body, boundary } = multipart([
      { name: 'manifest', body: manifest },
      { name: 'extensions', body: { assetRequestHeaders: {} } },
    ]);
    return new Response(body, {
      status: 200,
      headers: { ...protocolHeaders(protocol), 'content-type': `multipart/mixed; boundary=${boundary}` },
    });
  });

  // Varlıklar içerik değişmeyen adreslerde durur (her yayın yeni klasör); uzun önbellek güvenli.
  r.get('/varlik/*', async (c) => {
    const prefix = '/guncelleme/varlik/';
    const pathname = new URL(c.req.url).pathname;
    const idx = pathname.indexOf(prefix);
    let key = '';
    try {
      key = idx >= 0 ? decodeURIComponent(pathname.slice(idx + prefix.length)) : '';
    } catch {
      key = '';
    }
    const bucket = c.env.GUNCELLEME;
    // latest.json değişkendir; varlık olarak verilmez.
    if (!key || !bucket || key.endsWith('/latest.json')) return c.json({ error: 'not_found' }, 404);
    const obj = await bucket.get(key);
    if (!obj) return c.json({ error: 'not_found' }, 404);
    const headers: Record<string, string> = {
      'content-type': contentTypeFor(key, obj.httpMetadata?.contentType),
      'cache-control': 'public, max-age=31536000, immutable',
    };
    if (obj.httpEtag) headers.etag = obj.httpEtag;
    if (typeof obj.size === 'number') headers['content-length'] = String(obj.size);
    return new Response(obj.body, { status: 200, headers });
  });

  return r;
}
