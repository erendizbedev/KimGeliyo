import { describe, expect, it } from '@jest/globals';

import { Brand } from '@/constants/brand';
import { Marka } from '@/constants/marka';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi, YaziSatir } from '@/constants/yazi';

/**
 * Tasarım dizgesi bekçisi: ekranlar renk, yazı boyu, köşe ve boşluğu elle yazmaz;
 * src/constants/brand.ts, yazi.ts ve olcu.ts içindeki ölçülerden alır.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs') as {
  readdirSync(p: string, o: { withFileTypes: true }): { name: string; isDirectory(): boolean }[];
  readFileSync(p: string, e: string): string;
};
const KOK = process.cwd();

/** Kendi içerik paletini taşıyan dosyalar: etkinlik ikonları, kapı çizimi, davet kartı motifleri, burç, rozet ve paylaşım simgeleri. */
const RENK_SERBEST = [
  'src/components/kimgeliyo/icon.tsx',
  'src/components/giris/kapi-svg.ts',
  'src/components/giris/karsilama-ekrani.tsx',
  'src/app/(auth)/index.tsx',
  'src/components/kimgeliyo/invite-motifs.tsx',
  'src/components/burc/zodiac-badge.tsx',
  'src/components/kimgeliyo/badge-icon.tsx',
  'src/components/kimgeliyo/share-sheet.tsx',
  'src/components/kimgeliyo/share-bar.tsx',
];
/** Ölçü kuralının dışında kalan dosyalar (etkinlik ikonları hiç değişmez; karşılama ekranı ayrı işte). */
const OLCU_SERBEST = [
  'src/components/kimgeliyo/icon.tsx',
  'src/components/giris/karsilama-ekrani.tsx',
  'src/app/(auth)/index.tsx',
  'src/components/kimgeliyo/invite-motifs.tsx',
];
/** Google giriş düğmesindeki logo renkleri (Google'ın kendi renkleri). */
const GOOGLE_LOGO = new Set(['#EA4335', '#4285F4', '#FBBC05', '#34A853']);

function dosyalar(dizin: string, liste: string[] = []): string[] {
  for (const g of fs.readdirSync(`${KOK}/${dizin}`, { withFileTypes: true })) {
    const yol = `${dizin}/${g.name}`;
    if (g.isDirectory()) {
      if (g.name !== '__tests__') dosyalar(yol, liste);
    } else if (/\.tsx?$/.test(g.name)) liste.push(yol);
  }
  return liste;
}

const EKRANLAR = [...dosyalar('src/app'), ...dosyalar('src/components')];
const oku = (yol: string) => fs.readFileSync(`${KOK}/${yol}`, 'utf8');

function bul(rx: RegExp, serbest: string[], suz: (m: RegExpMatchArray) => boolean = () => true): string[] {
  const sonuc: string[] = [];
  for (const yol of EKRANLAR) {
    if (serbest.includes(yol)) continue;
    for (const m of oku(yol).matchAll(rx)) if (suz(m)) sonuc.push(`${yol}: ${m[0]}`);
  }
  return sonuc;
}

const sayilar = (o: Record<string, number>) => new Set(Object.values(o));

describe('tasarım dizgesi', () => {
  it('ekranlarda elle yazılmış renk yok', () => {
    const hatalar = bul(/['"](#[0-9A-Fa-f]{3,8})['"]|rgba?\(\s*\d/g, RENK_SERBEST, (m) => !GOOGLE_LOGO.has(m[1] ?? ''));
    expect(hatalar).toEqual([]);
  });

  it('ekranlarda elle yazılmış yazı boyu yok', () => {
    expect(bul(/fontSize: *\d/g, OLCU_SERBEST)).toEqual([]);
  });

  it('ölçekteki köşe ve boşluk değerleri elle yazılmıyor', () => {
    const kose = sayilar(Kose);
    const bosluk = sayilar(Bosluk);
    const koseHata = bul(/borderRadius: *(\d+)\b(?!\.)/g, OLCU_SERBEST, (m) => kose.has(Number(m[1])));
    const boslukHata = bul(
      /\b(?:padding|margin)(?:Top|Bottom|Left|Right|Start|End|Horizontal|Vertical)?: *(\d+)\b(?!\.)|\b(?:gap|rowGap|columnGap): *(\d+)\b(?!\.)/g,
      OLCU_SERBEST,
      (m) => bosluk.has(Number(m[1] ?? m[2])),
    );
    expect([...koseHata, ...boslukHata]).toEqual([]);
  });

  it('tek renk kaynağı: Marka değerleri Brand ile aynı', () => {
    expect(Marka.sari).toBe(Brand.yellow);
    expect(Marka.siyah).toBe(Brand.black);
    expect(Marka.krem).toBe(Brand.text);
  });

  it('ölçekler v0.20 görünümünü korur', () => {
    expect(Brand.yellow).toBe('#F2B705'); // Kapı sarısı (Tasarım 26, Fambo 18 Ara 2026)
    expect(Brand.coral).toBe('#FF8A6B');
  });

  it('tek, 6 adımlı yazı ölçeği (Tasarım 311)', () => {
    expect(Object.values(Yazi)).toEqual([13, 15, 17, 22, 30, 40]);
    expect(Object.keys(YaziSatir)).toEqual(Object.keys(Yazi));
    for (const k of Object.keys(Yazi) as (keyof typeof Yazi)[]) expect(YaziSatir[k]).toBeGreaterThan(Yazi[k]);
  });
});
