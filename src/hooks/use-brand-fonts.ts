/**
 * Android/iOS: yazı tipleri derleme sırasında APK'ya gömülür (app.json > expo-font eklentisi),
 * açılışta yüklenecek bir şey yoktur. Web sürümü use-brand-fonts.web.ts dosyasındadır.
 */
export function useBrandFonts(): boolean {
  return true;
}
