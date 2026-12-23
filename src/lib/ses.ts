import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { SESLER, type SesAdi } from '@/lib/ses-katalog';
import { sesTercihiKesinMi, sesTercihiniYukle, uygulamaSesleriAcikMi } from '@/lib/ses-tercih';

/**
 * Hazır oynatıcı. `basta`: sesin başında ve durmuş; basınca sarma beklemeden hemen çalar. `sariliyor`: başa sarma sürüyor.
 * Beş küçük dosya, uygulama ömrü boyunca birer oynatıcı (yeni ses yeni oynatıcı açmaz, bellek büyümez).
 */
type Oynatici = { p: AudioPlayer; basta: boolean; sariliyor: boolean; sira: number };

const oynaticilar = new Map<SesAdi, Oynatici>();
let sonCalan: SesAdi | null = null;
let modHazir = false;

/** Çalarken ilerleme bilgisi kullanılmaz: oynatıcı saniyede iki kez boşuna haber yollamasın (bitiş haberi yine gelir). */
const ILERLEME_ARALIGI_MS = 60_000;
/** Oynatıcılar açılışta teker teker kurulur; hepsi aynı kareye yığılmaz. */
const HAZIRLIK_ARALIGI_MS = 150;
/** Giriş sesi ses ayarının okunmasını en çok bu kadar bekler; daha geç kalan ses çalınmaz. */
const TERCIH_BEKLEME_MS = 1500;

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

/** Durdurur ve başa sarar; sarma bitince (arada yeniden çalınmadıysa) `sonra` çalışır. */
function basaSar(o: Oynatici, sonra: () => void) {
  const sira = ++o.sira;
  o.basta = false;
  o.sariliyor = true;
  o.p.pause();
  Promise.resolve(o.p.seekTo(0))
    .catch(() => {})
    .then(() => {
      if (o.sira !== sira) return;
      o.sariliyor = false;
      try {
        sonra();
      } catch {
        // Oynatıcı bu arada kapandıysa sessizce geç.
      }
    });
}

const hazirla = (o: Oynatici) => basaSar(o, () => void (o.basta = true));

function oynatici(ad: SesAdi): Oynatici {
  let o = oynaticilar.get(ad);
  if (!o) {
    const yeni: Oynatici = { p: createAudioPlayer(SESLER[ad], { updateInterval: ILERLEME_ARALIGI_MS }), basta: true, sariliyor: false, sira: 0 };
    // Ses bitince hemen başa sarılır: sonraki dokunuşta bekleme ve takılma olmaz.
    yeni.p.addListener('playbackStatusUpdate', (d) => {
      // Sarma sürerken gelen haber önceki çalışındır; yeni istenen sesi susturmasın.
      if (!d.didJustFinish || yeni.sariliyor) return;
      try {
        hazirla(yeni);
      } catch {
        // Oynatıcı kapandı.
      }
    });
    oynaticilar.set(ad, yeni);
    o = yeni;
  }
  return o;
}

/** İlk ekran çizildikten sonra bir kez çağrılır: bütün sesler dokunmadan önce belleğe hazırlanır. */
export function sesleriHazirla(): void {
  modAyarla();
  (Object.keys(SESLER) as SesAdi[]).forEach((ad, i) => {
    setTimeout(() => {
      try {
        if (uygulamaSesleriAcikMi()) oynatici(ad);
      } catch {
        // Hazırlanamazsa ilk dokunuşta yeniden denenir.
      }
    }, i * HAZIRLIK_ARALIGI_MS);
  });
}

/**
 * Sesi çalar. Asla hata fırlatmaz, ana akışı beklemez. Ekranlar bunu değil `dokunus`u (dokunus.ts) çağırır.
 * - "Uygulama sesleri" kapalıysa hiçbir uygulama içi ses çalmaz (giriş dahil).
 * - Aynı anda tek ses: yeni ses eskisini durdurur; aynı ses üst üste gelirse önce başa sarılır, sonra çalar.
 */
export function sesCal(ad: SesAdi): void {
  try {
    modAyarla();
    if (!sesTercihiKesinMi()) {
      // Giriş anı: hesabın ses ayarı henüz okunmadı. Okununca açıksa çalar.
      const istek = Date.now();
      void sesTercihiniYukle().then(() => {
        if (sesTercihiKesinMi() && Date.now() - istek <= TERCIH_BEKLEME_MS) sesCal(ad);
      });
      return;
    }
    if (!uygulamaSesleriAcikMi()) return;
    const onceki = sonCalan && sonCalan !== ad ? oynaticilar.get(sonCalan) : null;
    if (onceki && !onceki.basta) {
      try {
        hazirla(onceki);
      } catch {
        // Önceki ses zaten bitmiş olabilir.
      }
    }
    const o = oynatici(ad);
    sonCalan = ad;
    if (o.basta) {
      o.basta = false;
      o.p.play();
    } else {
      basaSar(o, () => o.p.play());
    }
  } catch {
    // Ses çalınamazsa sessizce geç.
  }
}
