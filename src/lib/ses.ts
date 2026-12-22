import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { SESLER, type SesAdi } from '@/lib/ses-katalog';
import { sesTercihiniYukle, uygulamaSesleriAcikMi } from '@/lib/ses-tercih';

/** Oynatıcılar tembel yaratılır ve uygulama ömrü boyunca yeniden kullanılır (5 küçük dosya). */
const oynaticilar = new Map<SesAdi, AudioPlayer>();
let sonCalan: SesAdi | null = null;
let modHazir = false;

function modAyarla() {
  if (modHazir) return;
  modHazir = true;
  // Telefon sessizdeyse uygulama sesleri çalmasın; başka uygulamanın müziğini kesme.
  setAudioModeAsync({
    playsInSilentMode: false,
    interruptionMode: 'mixWithOthers',
    allowsRecording: false,
    shouldPlayInBackground: false,
    shouldRouteThroughEarpiece: false,
  }).catch(() => {});
  void sesTercihiniYukle();
}

/**
 * Sesi çalar. Asla hata fırlatmaz, ana akışı beklemez. Ekranlar bunu değil `dokunus`u (dokunus.ts) çağırır.
 * - "Uygulama sesleri" kapalıysa hiçbir uygulama içi ses çalmaz (giriş dahil).
 * - Aynı anda tek ses: yeni ses eskisini durdurur.
 */
export function sesCal(ad: SesAdi): void {
  try {
    modAyarla();
    if (!uygulamaSesleriAcikMi()) return;
    if (sonCalan && sonCalan !== ad) {
      try {
        oynaticilar.get(sonCalan)?.pause();
      } catch {
        // Önceki ses zaten bitmiş olabilir.
      }
    }
    let p = oynaticilar.get(ad);
    if (!p) {
      p = createAudioPlayer(SESLER[ad]);
      oynaticilar.set(ad, p);
    }
    sonCalan = ad;
    Promise.resolve(p.seekTo(0)).catch(() => {});
    p.play();
  } catch {
    // Ses çalınamazsa sessizce geç.
  }
}
