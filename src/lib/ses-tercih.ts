/**
 * "Uygulama sesleri" ayarı (varsayılan açık). Kim Geliyo? sunucusunda durur (GET/PATCH
 * /me/settings, `app_sounds`); telefonda saklanmaz. Kapalıyken bütün
 * uygulama içi sesler susar; sistem bildirimleri bundan etkilenmez. Oturum açılınca kaynak bağlanır (sesTercihKaynaginiAyarla), kapanınca sökülür.
 */

/** Ayarın okunduğu/yazıldığı yer (uygulamada sunucu, testlerde sahte). */
export type SesTercihKaynagi = {
  oku(): Promise<boolean>;
  /** Yazar ve sunucunun kaydettiği değeri döner. */
  yaz(acik: boolean): Promise<boolean>;
};

let acik = true;
let kaynak: SesTercihKaynagi | null = null;
let yuklendi: Promise<void> | null = null;
let okundu = false;
const dinleyiciler = new Set<(acik: boolean) => void>();

function bildir() {
  dinleyiciler.forEach((f) => f(acik));
}

/** Anlık değer (eşzamanlı okunur; yüklenene kadar varsayılan açık). */
export function uygulamaSesleriAcikMi(): boolean {
  return acik;
}

/** Oturum yeni açıldıysa ilk okuma bitene kadar false: kapalı ses yanlışlıkla çalmasın. Okunamazsa varsayılan (açık) geçerlidir. */
export function sesTercihiKesinMi(): boolean {
  return !kaynak || okundu;
}

/** Oturum açılınca sunucu bağlanır; null = oturum kapandı (varsayılana döner). */
export function sesTercihKaynaginiAyarla(yeni: SesTercihKaynagi | null): void {
  kaynak = yeni;
  yuklendi = null;
  okundu = false;
  if (!yeni) {
    acik = true;
    bildir();
  }
}

/** Tercihi sunucudan bir kez yükler; hata olursa varsayılan (açık) kalır, sonraki çağrıda tekrar denenir. */
export function sesTercihiniYukle(): Promise<void> {
  const k = kaynak;
  if (!k) return Promise.resolve();
  yuklendi ??= k
    .oku()
    .then((v) => {
      if (kaynak !== k) return;
      acik = v;
      okundu = true;
      bildir();
    })
    .catch(() => {
      if (kaynak === k) okundu = true;
      yuklendi = null;
    });
  return yuklendi;
}

/**
 * Ayarı değiştirir: ekranda hemen değişir, sunucuya yazılamazsa eski değere döner.
 * Kaydedildiyse true.
 */
export async function uygulamaSesleriniAyarla(deger: boolean): Promise<boolean> {
  const onceki = acik;
  acik = deger;
  bildir();
  const k = kaynak;
  if (!k) return true;
  try {
    acik = await k.yaz(deger);
    okundu = true;
    bildir();
    return true;
  } catch {
    acik = onceki;
    bildir();
    return false;
  }
}

export function sesTercihineAboneOl(f: (acik: boolean) => void): () => void {
  dinleyiciler.add(f);
  return () => {
    dinleyiciler.delete(f);
  };
}

/** Yalnızca testler için. */
export function sesTercihiniSifirla(): void {
  acik = true;
  kaynak = null;
  yuklendi = null;
  okundu = false;
  dinleyiciler.clear();
}
