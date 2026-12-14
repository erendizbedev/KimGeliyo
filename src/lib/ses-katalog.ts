/**
 * Ses sistemi v2 kataloğu (docs/ses/ses-sistemi-v2/README.md). Ses adı → require edilmiş dosya.
 * Mikro sesler WAV (MP3 başa ~25 ms gecikme ekler). Sistem bildirim sesleri burada değil:
 * bkz. event-reminders.ts ve app.json (expo-notifications "sounds").
 */
export type SesGrubu = 'uygulama-ici' | 'marka';

export const UYGULAMA_ICI_SESLER = {
  isaret_geliyor: require('../../assets/sounds/isaret_geliyor.wav'),
  isaret_gelmiyor: require('../../assets/sounds/isaret_gelmiyor.wav'),
  tepki: require('../../assets/sounds/tepki.wav'),
  hata: require('../../assets/sounds/hata.wav'),
  puan_artti: require('../../assets/sounds/puan_artti.wav'),
  puan_dustu: require('../../assets/sounds/puan_dustu.wav'),
  bulusma_olustu: require('../../assets/sounds/bulusma_olustu.wav'),
  davet_gitti: require('../../assets/sounds/davet_gitti.wav'),
  /** Yeni buluşma düğmesi (onaylı, v2 öncesi). */
  tik_tik: require('../../assets/sounds/tik-tik.wav'),
  /** Genel dokunma (earshot, 13 Ara 2026). */
  dokunma_genel: require('../../assets/sounds/dokunma_genel.wav'),
  /** Ayar anahtarı açılınca. */
  ayar_anahtari: require('../../assets/sounds/ayar_anahtari.wav'),
  /** Sekme geçişi. */
  sekme_gecis: require('../../assets/sounds/sekme_gecis.wav'),
  /** Alt menüdeki dört ana sekme arası geçiş: mekanik tuş (earshot, 14 Ara 2026). */
  alt_menu_gecis: require('../../assets/sounds/alt_menu_gecis.wav'),
  /** Etkinlik oluştur girişi: resepsiyon zili (earshot bell/desk, 14 Ara 2026). */
  etkinlik_olustur: require('../../assets/sounds/etkinlik_olustur.wav'),
} as const;

export const MARKA_SESLERI = {
  acilis: require('../../assets/sounds/acilis.wav'),
  giris_basarili: require('../../assets/sounds/giris_basarili.wav'),
  /** Karşılama ekranı kapı zili (kullanıcı değiştirmedi). */
  kapi_zili: require('../../assets/sounds/kapi-zili.mp3'),
} as const;

export type UygulamaIciSesAdi = keyof typeof UYGULAMA_ICI_SESLER;
export type MarkaSesAdi = keyof typeof MARKA_SESLERI;
export type SesAdi = UygulamaIciSesAdi | MarkaSesAdi;

export const SESLER: Readonly<Record<SesAdi, number>> = { ...UYGULAMA_ICI_SESLER, ...MARKA_SESLERI };

export function sesGrubu(ad: SesAdi): SesGrubu {
  return ad in MARKA_SESLERI ? 'marka' : 'uygulama-ici';
}
