#!/usr/bin/env node
/**
 * Tek kullanımlık Premium kodu üretir (src/premium-kod.ts ile aynı alfabe ve özet).
 *
 *   node scripts/kod-uret.mjs --adet 1 --gun omur --grup ilk --cikti ./kodlar
 *
 * --gun: gün sayısı (30, 365) ya da "omur" (ömür boyu). Zorunlu.
 * Çıktı klasörüne iki dosya yazar: <grup>.csv (kodların kendisi, GİZLİ, repoya koyma) ve
 * <grup>.sql (yalnızca özetler). Sonra: npx wrangler d1 execute kimgeliyo-db --remote --file <grup>.sql
 */
import { createHash, randomInt } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 12;

export function newCode() {
  let s = '';
  for (let i = 0; i < CODE_LENGTH; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `KG-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}

export const hashOf = (code) => createHash('sha256').update(`KG-${code.replace(/^KG-/, '').replace(/-/g, '')}`).digest('hex');

export function buildBatch({ count, days, batch, now = Date.now() }) {
  const codes = new Set();
  while (codes.size < count) codes.add(newCode());
  const list = [...codes];
  const d = days == null ? 'NULL' : String(days);
  const sql = list
    .map((c) => `INSERT INTO premium_kodlari (code_hash, days, batch, created_at) VALUES ('${hashOf(c)}', ${d}, '${batch}', ${now});`)
    .join('\n');
  const csv = ['kod,sure,grup', ...list.map((c) => `${c},${days == null ? 'omur' : `${days} gun`},${batch}`)].join('\n');
  return { codes: list, sql: `${sql}\n`, csv: `${csv}\n` };
}

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const count = Number(arg('adet') ?? 1);
  const gun = arg('gun');
  const batch = arg('grup') ?? new Date().toISOString().slice(0, 10);
  const out = arg('cikti') ?? '.';
  if (!Number.isInteger(count) || count < 1 || count > 10000) throw new Error('--adet 1..10000 olmalı');
  if (!gun) throw new Error('--gun zorunlu: gün sayısı ya da "omur"');
  const days = gun === 'omur' ? null : Number(gun);
  if (days !== null && (!Number.isInteger(days) || days < 1)) throw new Error('--gun pozitif tam sayı ya da "omur"');
  if (!/^[a-z0-9-]{1,40}$/.test(batch)) throw new Error('--grup yalnızca küçük harf, rakam, tire');
  const { sql, csv } = buildBatch({ count, days, batch });
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, `${batch}.csv`), csv, { mode: 0o600 });
  writeFileSync(join(out, `${batch}.sql`), sql);
  console.log(`${count} kod: ${join(out, `${batch}.csv`)} (gizli) · ${join(out, `${batch}.sql`)} (sunucuya yüklenecek)`);
}
