/**
 * Doğal ses seti v5 (Fambo onayladı, 22 Ara 2026; docs/ses/dogal-v5/README.md). Ses adı → dosya.
 * Gerçek kalimba, marimba, vibrafon ve ahşap kayıtları; sentez yok. WAV: MP3 başa ~25 ms gecikme ekler.
 * Hangi anda ne çalacağı burada değil, src/lib/dokunus.ts içinde. Bildirim sesleri: event-reminders.ts, push-native.ts ve app.json.
 */
export const SESLER = {
  /** 701 */
  dugme_tok: require('../../assets/sounds/dugme_tok.wav'),
  /** 702 */
  geliyorum: require('../../assets/sounds/geliyorum.wav'),
  /** 703 */
  gelemem: require('../../assets/sounds/gelemem.wav'),
  /** 704 */
  oldu: require('../../assets/sounds/oldu.wav'),
  /** 705 */
  olmadi: require('../../assets/sounds/olmadi.wav'),
} as const satisfies Record<string, number>;

export type SesAdi = keyof typeof SESLER;
