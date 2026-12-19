/**
 * KimGeliyo? marka renkleri ve yazı tipleri.
 * Renkler: "Sevdiğim Tasarım" (Fambo, 19 Ara 2026; /mnt/project-files/tasarim/sevdigim-43/):
 * siyah zemin, #131317 kart, pastel gradyan (lavanta → şeftali → nane), logo sarısı #F5CF4A.
 * Yazı: Inter (başlıklar Inter Bold).
 * Yazı boyları: src/constants/yazi.ts. Köşe ve boşluk: src/constants/olcu.ts.
 * Kural: ekranlarda renk, yazı boyu, köşe ve boşluk elle yazılmaz; bu dosyalardan alınır
 * (src/lib/__tests__/tasarim-dizgesi.test.ts denetler).
 * Android'de yazı tipleri APK'ya gömülüdür (app.json > expo-font); aile adı = dosya adı.
 */
export const Brand = {
  /**
   * Ana vurgu. Sevdiğim Tasarım (Fambo, 19 Ara 2026): eski Kapı sarısının yerini pastel lavanta aldı.
   * Ad geriye uyum için "yellow" kaldı; logo sarısı ayrı: `logoSari`.
   */
  yellow: '#CDB8F5',
  /** Zemin: siyah (aurora üstte siyaha söner) */
  black: '#000000',
  surface: '#131317',
  surfaceRaised: '#1C1C22',
  drawer: '#0E0E11',
  /** Kart ve ayraç kenarı (süs; kontrast şartı yok). */
  line: '#34343C',
  /** Giriş kutusu, aç/kapa, ikincil düğme kenarı: siyah ve kart üstünde ≥3:1 (WCAG 1.4.11). */
  kenarGuclu: '#6E6B78',
  text: '#F3EDE2',
  /** İkincil yazı, ipucu, placeholder: siyahta 10.3:1, kartta 9.1:1 (WCAG AA). */
  textMuted: '#B8B4C2',
  danger: '#F5A9C8',
  yellowSoft: 'rgba(205,184,245,0.16)',
  scrim: 'rgba(0,0,0,0.66)',
  /** Vurgu (pastel) dolgusunun üstündeki koyu yazı */
  onAccent: '#141218',
  secondary: '#A9E8CB',
  success: '#A9E8CB',
  warning: '#F8C6A8',

  /** Basılı vurgu düğmesi, koyu lavanta */
  yellowDark: '#A993D9',
  /** Vurgu saydamlıkları (çerçeve, parıltı, gölge) */
  yellowA05: 'rgba(205,184,245,0.05)',
  yellowA20: 'rgba(205,184,245,0.2)',
  yellowA28: 'rgba(205,184,245,0.28)',
  yellowA35: 'rgba(205,184,245,0.35)',
  yellowA45: 'rgba(205,184,245,0.45)',
  yellowA55: 'rgba(205,184,245,0.55)',
  yellowLight: '#E6DCFA',
  /** Yüzen alt menü zemini ve ince açık kenarı */
  glass: 'rgba(19,19,23,0.94)',
  glassEdge: 'rgba(255,255,255,0.08)',
  zilIkon: '#141218',
  /** Yan yüzey */
  wing: '#16161B',
  /** En soluk yazı (tarih, sayaç altı): koyu lavanta zeminde bile ≥4.5:1 */
  textFaint: '#9C99A6',
  gray: '#8A8794',
  checkboxLine: '#6E6B78',
  /** Kapalı düğme */
  disabledText: '#6A6773',
  disabledLine: '#3A3842',
  /** Tehlike düğmesi */
  dangerStrong: '#E0789F',
  dangerPressed: '#C4648A',
  dangerSoft: 'rgba(245,169,200,0.14)',
  /** Canlı etkinlik ve "gelmiyor" */
  coral: '#FF8A6B',
  coralSurface: '#3B2420',
  successSurface: '#1F3A30',
  yellowSurface: '#2C2640',
  premiumSurface: '#2C251A',
  /** Altın kart (yan menü premium, yıl özeti) */
  goldLight: '#F2C862',
  goldDeep: '#E8A03C',
  goldInk: '#3A2A10',
  goldInkSoft: '#4A3410',
  goldInkDrawer: '#46341A',
  goldEdge: 'rgba(255,236,190,0.7)',
  /** Pembe ve yeşil kutular */
  pink: '#F5A9C8',
  pinkText: '#F5A9C8',
  pinkSurface: '#3A2030',
  pinkLine: '#5A3448',
  greenText: '#A9E8CB',
  greenSurface: '#1F3A30',
  greenLine: '#2F5446',
  shadow: '#000',

  /* --- Sevdiğim Tasarım (Fambo, 19 Ara 2026) --- */
  /** Logo yazısındaki "Geliyo" sarısı */
  logoSari: '#F5CF4A',
  lavanta: '#CDB8F5',
  lavantaZemin: '#2C2640',
  seftali: '#F8C6A8',
  seftaliZemin: '#3A2A22',
  nane: '#A9E8CB',
  naneZemin: '#1F3A30',
  pembe: '#F5A9C8',
  pembeZemin: '#3A2030',
  mavi: '#A9D3F5',
  maviZemin: '#1E2C3A',
  /** Pastel dolgu üstündeki koyu yazı */
  koyuYazi: '#141218',
  /** Üst çubuk yuvarlak düğme zemini */
  ikonDugme: '#141418',
  /** Aurora ışıkları */
  auroraLavanta: '#5B5378',
  auroraYesil: '#2F4A3E',
  auroraSeftali: '#5A4436',
  /** Öne çıkan kartın renkli parıltısı */
  parilti: 'rgba(205,184,245,0.22)',
  pariltiSeftali: 'rgba(248,198,168,0.18)',
  beyaz: '#FFFFFF',
} as const;

/**
 * Yüksek kontrast (Ayarlar > Yüksek kontrast): ikincil yazılar beyaza yakın, kenarlar belirgin.
 * Değerler normal paletteki hiçbir renkle aynı değil (iki yönlü çeviri için; bkz. kontrastRengi).
 */
export const YUKSEK_KONTRAST_RENK = {
  textMuted: '#ECE8F2',
  textFaint: '#DCD8E4',
  gray: '#D8D4E0',
  line: '#8E8B98',
  kenarGuclu: '#C4C0CE',
  checkboxLine: '#C4C0CE',
  disabledText: '#A5A2AE',
  pinkLine: '#E59BBB',
} as const satisfies Partial<Record<keyof typeof Brand, string>>;

type KontrastAnahtar = keyof typeof YUKSEK_KONTRAST_RENK;
const KONTRAST_ANAHTARLARI = Object.keys(YUKSEK_KONTRAST_RENK) as KontrastAnahtar[];
/** Normal paletin ilk hali (yüksek kontrast kapatılınca geri yüklenir). */
const NORMAL_RENK: Record<KontrastAnahtar, string> = Object.fromEntries(KONTRAST_ANAHTARLARI.map((k) => [k, Brand[k]])) as Record<KontrastAnahtar, string>;
const NORMALDEN_YUKSEGE = new Map<string, string>(KONTRAST_ANAHTARLARI.map((k) => [NORMAL_RENK[k].toUpperCase(), YUKSEK_KONTRAST_RENK[k]]));
const YUKSEKTEN_NORMALE = new Map<string, string>(KONTRAST_ANAHTARLARI.map((k) => [YUKSEK_KONTRAST_RENK[k].toUpperCase(), NORMAL_RENK[k]]));

/**
 * Brand'deki ikincil yazı ve kenar değerlerini yüksek kontrasta (ya da geri normale) çevirir.
 * Ekranlar `Brand.textMuted` gibi değerleri çizim anında okuduğu için yeniden çizilince yeni renk görünür.
 */
export function markaKontrastiniUygula(acik: boolean): void {
  const yazilabilir = Brand as unknown as Record<string, string>;
  for (const k of KONTRAST_ANAHTARLARI) yazilabilir[k] = acik ? YUKSEK_KONTRAST_RENK[k] : NORMAL_RENK[k];
}

/** Stil içindeki bir rengi seçili kontrasta çevirir (StyleSheet'e yüklenirken yakalanmış eski değerler için). */
export function kontrastRengi(deger: string, acik: boolean): string {
  return (acik ? NORMALDEN_YUKSEGE : YUKSEKTEN_NORMALE).get(deger.toUpperCase()) ?? deger;
}

/** Ana vurgu gradyanı: lavanta → şeftali → nane (soldan sağa). */
export const PASTEL_GRADYAN = [Brand.lavanta, Brand.seftali, Brand.nane] as const;

/** Pastel tonlar (hap, ikon kutusu, avatar). */
export type PastelTon = 'lavanta' | 'seftali' | 'nane' | 'pembe' | 'mavi';
export const PASTEL_TON: Record<PastelTon, { renk: string; zemin: string }> = {
  lavanta: { renk: Brand.lavanta, zemin: Brand.lavantaZemin },
  seftali: { renk: Brand.seftali, zemin: Brand.seftaliZemin },
  nane: { renk: Brand.nane, zemin: Brand.naneZemin },
  pembe: { renk: Brand.pembe, zemin: Brand.pembeZemin },
  mavi: { renk: Brand.mavi, zemin: Brand.maviZemin },
};

export const BrandFonts = {
  /** Sevdiğim Tasarım: bütün başlıklar Inter Bold */
  heading: 'Inter-Bold',
  /** Logo yazısı ve büyük sayılar */
  headingBold: 'Inter-Bold',
  bold: 'Inter-Bold',
  body: 'Inter-Regular',
  bodyMedium: 'Inter-Medium',
  bodySemiBold: 'Inter-SemiBold',
  /** Büyük başlık ve isimler */
  display: 'Inter-Bold',
} as const;

/** Dokunma hedefi alt sınırı (dp). */
export const TOUCH_MIN = 48;
