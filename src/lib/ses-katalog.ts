/**
 * Marka ses seti v6, "kim, kim... geldi" ezgisi (Fambo onayladı, 24 Ara 2026; docs/ses/marka-v6/README.md). Ses adı → dosya.
 * Gerçek piyano ve blokflüt kayıtları; sentez yok. WAV: MP3 başa ~25 ms gecikme ekler.
 * Hangi anda ne çalacağı burada değil, src/lib/dokunus.ts içinde. Bildirim sesleri: event-reminders.ts, push-native.ts ve app.json.
 */
export const SESLER = {
  /** Tek "kim" vuruşu */
  dugme_tok: require('../../assets/sounds/dugme_tok.wav'),
  /** İki nota yukarı: kişi geldi */
  geliyorum: require('../../assets/sounds/geliyorum.wav'),
  /** İki nota aşağı */
  gelemem: require('../../assets/sounds/gelemem.wav'),
  /** Ezginin tamamı */
  oldu: require('../../assets/sounds/oldu.wav'),
  /** İki boğuk vuruş, geliş yok */
  olmadi: require('../../assets/sounds/olmadi.wav'),
} as const satisfies Record<string, number>;

export type SesAdi = keyof typeof SESLER;
