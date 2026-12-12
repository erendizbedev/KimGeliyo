/**
 * KimGeliyo? marka renkleri ve yazı tipleri.
 * Renkler: "Yumuşak gece" paleti (Fambo seçti, 12 Aralık 2026; docs/tasarim/tema-yumusak-gece/).
 * Başlıklar: Bricolage Grotesque (Fambo seçti, 12 Aralık 2026). Açıklamalar: Inter (ince, rahat okunan).
 * Yazı boyları: src/constants/yazi.ts.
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
} as const;

export const BrandFonts = {
  heading: 'BricolageGrotesque-Medium',
  /** Logo yazısı ve büyük sayılar */
  headingBold: 'BricolageGrotesque-SemiBold',
  body: 'Inter-Regular',
  bodyMedium: 'Inter-Medium',
  bodySemiBold: 'Inter-SemiBold',
} as const;

/** Dokunma hedefi alt sınırı (dp). */
export const TOUCH_MIN = 48;
