/**
 * Köşe yuvarlaklığı ve boşluk ölçeği. Değerler tasarımdaki ölçüdür;
 * ARAYUZ_OLCEGI (src/constants/olcek.ts) bunları ayrıca küçültür.
 * Ekranlarda borderRadius, padding, margin ve gap elle yazılmaz, buradan alınır.
 * Ölçek dışı tek seferlik değerler (daire için boyutun yarısı, 1-3 dp optik ayar) yerinde kalabilir.
 */
export const Kose = {
  k4: 4,
  k8: 8,
  /** Küçük kart, giriş kutusu */
  k12: 12,
  /** Kart */
  k16: 16,
  k20: 20,
  k24: 24,
  /** Hap ve daire */
  tam: 999,
} as const;

/** Sayfa kenar boşluğu: üst çubuk, içerik ve alt düğme aynı hizada başlar ve biter (StyleSheet içinde kullanılır). */
export const SAYFA_KENAR = 20;

/**
 * İkon boyları (tasarımdaki ölçü; çizerken ETKIN_OLCEK ile çarpılır). Bütün ekranlarda yalnız bu dört boy kullanılır:
 * kucuk: hap ve küçük düğme · orta: satır oku, düğme ikonu · buyuk: üst çubuk · dev: boş ekran.
 */
export const Ikon = { kucuk: 16, orta: 20, buyuk: 22, dev: 32 } as const;

export const Bosluk = {
  b2: 2,
  b4: 4,
  b6: 6,
  b8: 8,
  b10: 10,
  b12: 12,
  b14: 14,
  b16: 16,
  b18: 18,
  b20: 20,
  b22: 22,
  b24: 24,
  b28: 28,
  b32: 32,
  b40: 40,
  b48: 48,
  b56: 56,
} as const;
