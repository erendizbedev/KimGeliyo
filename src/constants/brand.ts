/**
 * KimGeliyo? marka renkleri ve yazı tipleri.
 * Başlıklar: Anton (kalın, marka). Açıklamalar: Inter (ince, rahat okunan).
 * Android'de yazı tipleri APK'ya gömülüdür (app.json > expo-font); aile adı = dosya adı.
 */
export const Brand = {
  yellow: '#F2B705',
  black: '#0B0B0B',
  surface: '#161616',
  surfaceRaised: '#232323',
  drawer: '#121212',
  line: '#2C2C2C',
  text: '#EFE9DA',
  textMuted: '#B9B2A2',
  danger: '#FF8A7A',
  yellowSoft: 'rgba(242,183,5,0.16)',
  scrim: 'rgba(0,0,0,0.62)',
} as const;

export const BrandFonts = {
  heading: 'Anton',
  body: 'Inter-Regular',
  bodyMedium: 'Inter-Medium',
  bodySemiBold: 'Inter-SemiBold',
} as const;

/** Dokunma hedefi alt sınırı (dp). */
export const TOUCH_MIN = 48;
