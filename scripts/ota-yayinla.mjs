#!/usr/bin/env node
/**
 * Kendi sunucumuzdan (api.kimgeliyo.com/guncelleme, R2 kovası kimgeliyo-guncelleme) uygulama
 * güncellemesi (OTA) hazırlar. Hiçbir şey yüklemez: dosyaları R2 anahtarlarıyla aynı düzende
 * dist/ota-yayin/ altına yazar ve yükleme komutlarını (dist/ota-yayin/yukle.sh) basar.
 *
 * Kullanım: node scripts/ota-yayinla.mjs
 * Güncelleme yalnızca aynı sürümdeki (app.json "version" = runtimeVersion) APK'lara gider.
 * Yalnızca JS/görsel değişikliği OTA ile gider; yeni yerel paket ya da izin yeni APK ister.
 */
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOVA = 'kimgeliyo-guncelleme';
const PLATFORM = 'android';
const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const exportDir = join(kok, 'dist', 'ota-export');
const cikti = join(kok, 'dist', 'ota-yayin');

const TURLER = {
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
const tur = (ext) => TURLER[String(ext).toLowerCase()] ?? 'application/octet-stream';

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const calistir = (args, opts = {}) => execFileSync(npx, args, { cwd: kok, encoding: 'utf8', ...opts });

// 1) Uygulama ayarı ve runtimeVersion (policy "appVersion" → app.json "version").
const config = JSON.parse(calistir(['expo', 'config', '--type', 'public', '--json'], { stdio: ['ignore', 'pipe', 'inherit'] }));
const rv = config.runtimeVersion;
const runtimeVersion = typeof rv === 'string' ? rv : rv?.policy === 'appVersion' ? config.version : null;
if (!runtimeVersion || !/^[0-9A-Za-z._-]{1,64}$/.test(runtimeVersion)) {
  console.error('runtimeVersion okunamadı (app.json: runtimeVersion.policy "appVersion" ve version olmalı).');
  process.exit(1);
}

// 2) JS paketi ve varlıklar.
rmSync(exportDir, { recursive: true, force: true });
calistir(['expo', 'export', '--platform', PLATFORM, '--output-dir', exportDir], { stdio: 'inherit' });
const meta = JSON.parse(readFileSync(join(exportDir, 'metadata.json'), 'utf8')).fileMetadata?.[PLATFORM];
if (!meta?.bundle) {
  console.error('metadata.json içinde android paketi yok.');
  process.exit(1);
}

// 3) Dosyaları R2 düzeninde kopyala, özeti (latest.json) yaz.
const id = randomUUID();
const onEk = `${runtimeVersion}/${PLATFORM}/${id}`;
rmSync(cikti, { recursive: true, force: true });
const yuklenecek = [];

function varlik(goreli, ext, contentType) {
  const kaynak = join(exportDir, goreli);
  const veri = readFileSync(kaynak);
  const path = `${onEk}/${goreli.split('\\').join('/')}`;
  const hedef = join(cikti, path);
  mkdirSync(dirname(hedef), { recursive: true });
  cpSync(kaynak, hedef);
  yuklenecek.push({ path, dosya: hedef, contentType });
  return {
    path,
    hash: createHash('sha256').update(veri).digest('base64url'),
    key: createHash('md5').update(veri).digest('hex'),
    contentType,
    ...(ext ? { fileExtension: `.${ext}` } : {}),
  };
}

const launchAsset = varlik(meta.bundle, null, 'application/javascript');
const assets = (meta.assets ?? []).map((a) => varlik(a.path, a.ext, tur(a.ext)));
const ozet = {
  id,
  createdAt: new Date().toISOString(),
  runtimeVersion,
  launchAsset,
  assets,
  metadata: {},
  // Güncellenen uygulamada Constants.expoConfig bu ayarı okur.
  extra: { expoClient: config },
};
const latestKey = `${runtimeVersion}/${PLATFORM}/latest.json`;
const latestDosya = join(cikti, latestKey);
mkdirSync(dirname(latestDosya), { recursive: true });
writeFileSync(latestDosya, JSON.stringify(ozet, null, 2));

// 4) Yükleme komutları: önce dosyalar, en son latest.json (telefonlar eksik dosya görmesin).
const tirnak = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
const komut = (key, dosya, ct) => `npx wrangler r2 object put ${tirnak(`${KOVA}/${key}`)} --file ${tirnak(dosya)} --content-type ${tirnak(ct)} --remote`;
const satirlar = [
  '#!/bin/sh',
  `# Kim Geliyo OTA ${id} (runtimeVersion ${runtimeVersion}). wrangler girişi yapılmış bilgisayarda çalıştırın (wrangler r2 object put).`,
  'set -e',
  ...yuklenecek.map((y) => komut(y.path, y.dosya, y.contentType)),
  komut(latestKey, latestDosya, 'application/json'),
];
const betik = join(cikti, 'yukle.sh');
writeFileSync(betik, `${satirlar.join('\n')}\n`, { mode: 0o755 });

console.log(`\nGüncelleme hazır: ${id}`);
console.log(`runtimeVersion: ${runtimeVersion} · ${assets.length} varlık · klasör: ${cikti}`);
console.log(`Yükleme komutları (${betik}):\n`);
console.log(satirlar.slice(3).join('\n'));
