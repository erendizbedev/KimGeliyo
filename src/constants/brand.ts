/**
 * KimGeliyo? marka renkleri ve yazı tipleri.
 * Renkler: "Yumuşak gece" paleti (Fambo seçti, 12 Aralık 2026; docs/tasarim/tema-yumusak-gece/).
 * Başlıklar: Bricolage Grotesque (Fambo seçti, 12 Aralık 2026). Açıklamalar: Inter (ince, rahat okunan).
 * Yazı boyları: src/constants/yazi.ts. Köşe ve boşluk: src/constants/olcu.ts.
 * Kural: ekranlarda renk, yazı boyu, köşe ve boşluk elle yazılmaz; bu dosyalardan alınır
 * (src/lib/__tests__/tasarim-dizgesi.test.ts denetler).
 * Android'de yazı tipleri APK'ya gömülüdür (app.json > expo-font); aile adı = dosya adı.
 */
export const Brand = {
  /** Vurgu (eski sarı) */
  yellow: '#E8B64C',
  /** Zemin */
  black: '#1A1816',
  surface: '#24211E',
  surfaceRaised: '#2E2A26',
  drawer: '#1F1C1A',
  line: '#3B3631',
  text: '#EDE6D6',
  textMuted: '#B3AB9B',
  danger: '#F0907E',
  yellowSoft: 'rgba(232,182,76,0.16)',
  scrim: 'rgba(0,0,0,0.62)',
  /** Vurgu dolgusunun üstündeki yazı */
  onAccent: '#1A1816',
  secondary: '#9DB59A',
  success: '#93C99E',
  warning: '#EFA46B',

  /** Basılı vurgu düğmesi, koyu sarı */
  yellowDark: '#C9963A',
  /** Vurgu saydamlıkları (çerçeve, parıltı, gölge) */
  yellowA05: 'rgba(232,182,76,0.05)',
  yellowA20: 'rgba(232,182,76,0.2)',
  yellowA28: 'rgba(232,182,76,0.28)',
  yellowA35: 'rgba(232,182,76,0.35)',
  yellowA45: 'rgba(232,182,76,0.45)',
  yellowA55: 'rgba(232,182,76,0.55)',
  /** Kapı kanadı, yan yüzey */
  wing: '#211E1B',
  /** En soluk yazı */
  textFaint: '#8A8278',
  gray: '#6B665A',
  checkboxLine: '#5A544D',
  /** Kapalı düğme */
  disabledText: '#6E675E',
  disabledLine: '#5E584F',
  /** Tehlike düğmesi */
  dangerStrong: '#C8644E',
  dangerPressed: '#A6503D',
  dangerSoft: 'rgba(240,144,126,0.14)',
  /** Canlı etkinlik ve "gelmiyor" (mercan; değer v0.20 ile aynı) */
  coral: '#FF8A6B',
  coralSurface: '#3B2420',
  successSurface: '#1F3324',
  yellowSurface: '#3A3020',
  premiumSurface: '#2C251A',
  /** Altın kart (yan menü premium, yıl özeti) */
  goldLight: '#F2C862',
  goldDeep: '#E8A03C',
  goldInk: '#3A2A10',
  goldInkSoft: '#4A3410',
  goldInkDrawer: '#46341A',
  goldEdge: 'rgba(255,236,190,0.7)',
  /** Yıl özeti pembe ve yeşil kutular */
  pink: '#FF6B95',
  pinkText: '#FF8FB8',
  pinkSurface: '#2E2228',
  pinkLine: '#4A3040',
  greenText: '#7BE08F',
  greenSurface: '#1F2A22',
  greenLine: '#2F4A36',
  shadow: '#000',
} as const;

export const BrandFonts = {
  heading: 'BricolageGrotesque-Medium',
  /** Logo yazısı ve büyük sayılar */
  headingBold: 'BricolageGrotesque-SemiBold',
  body: 'Inter-Regular',
  bodyMedium: 'Inter-Medium',
  bodySemiBold: 'Inter-SemiBold',
  /** Büyük başlık ve isimler */
  display: 'Anton',
} as const;

/** Dokunma hedefi alt sınırı (dp). */
export const TOUCH_MIN = 48;
