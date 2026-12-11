import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { SESLER, sesGrubu, type SesAdi, type SesGrubu } from '@/lib/ses-katalog';
import { sesTercihiniYukle, uygulamaSesleriAcikMi } from '@/lib/ses-tercih';

export type { SesAdi } from '@/lib/ses-katalog';

/** Oynatıcılar tembel yaratılır ve uygulama ömrü boyunca yeniden kullanılır (en çok 12 küçük dosya). */
const oynaticilar = new Map<SesAdi, AudioPlayer>();
const sonCalan: Partial<Record<SesGrubu, SesAdi>> = {};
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
 * Sesi çalar. Asla hata fırlatmaz, ana akışı beklemez.
 * - Uygulama içi sesler "Uygulama sesleri" kapalıysa çalmaz; marka sesleri etkilenmez.
 * - Aynı grupta aynı anda tek ses: yeni ses eskisini durdurur. Marka sesleri birbirini keser (çakışmaz);
 *   uygulama içi mikro sesler çalan marka sesini kesmez.
 */
export function sesCal(ad: SesAdi): void {
  try {
    modAyarla();
    const grup = sesGrubu(ad);
    if (grup === 'uygulama-ici' && !uygulamaSesleriAcikMi()) return;
    const onceki = sonCalan[grup];
    if (onceki && onceki !== ad) {
      try {
        oynaticilar.get(onceki)?.pause();
      } catch {
        // Önceki ses zaten bitmiş olabilir.
      }
    }
    let p = oynaticilar.get(ad);
    if (!p) {
      p = createAudioPlayer(SESLER[ad]);
      oynaticilar.set(ad, p);
    }
    sonCalan[grup] = ad;
    Promise.resolve(p.seekTo(0)).catch(() => {});
    p.play();
  } catch {
    // Ses çalınamazsa sessizce geç.
  }
}

/** Çalan sesi durdurur (örn. ekrandan çıkınca zil). */
export function sesDurdur(ad: SesAdi): void {
  try {
    oynaticilar.get(ad)?.pause();
  } catch {
    // Sessizce geç.
  }
}

/** Tüm oynatıcıları serbest bırakır (testler ve bellek baskısı için). */
export function sesleriBosalt(): void {
  for (const p of oynaticilar.values()) {
    try {
      p.remove();
    } catch {
      // Sessizce geç.
    }
  }
  oynaticilar.clear();
  delete sonCalan['uygulama-ici'];
  delete sonCalan.marka;
}

/** Bileşenlerde kullanım: kararlı bir `cal` fonksiyonu. */
export function useSes() {
  return { cal: sesCal, durdur: sesDurdur };
}

let acilisCalindi = false;
/** Açılış sesi süreç başına en çok bir kez; giriş/kayıt sesi çaldıysa açılış çalmaz (marka sesleri çakışmasın). */
export function acilisSesiniCal(): void {
  if (acilisCalindi) return;
  acilisCalindi = true;
  sesCal('acilis');
}
export function acilisSesiniAtla(): void {
  acilisCalindi = true;
}
