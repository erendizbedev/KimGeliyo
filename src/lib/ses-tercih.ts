import Storage from 'expo-sqlite/kv-store';

/** "Uygulama sesleri" ayarı (varsayılan açık). Cihazda kv-store'da durur; marka sesleri ve sistem bildirimleri bundan etkilenmez. */
export const SES_TERCIH_ANAHTARI = 'ayar:uygulama-sesleri';

let acik = true;
let yuklendi: Promise<void> | null = null;
const dinleyiciler = new Set<(acik: boolean) => void>();

/** Anlık değer (eşzamanlı okunur; yüklenene kadar varsayılan açık). */
export function uygulamaSesleriAcikMi(): boolean {
  return acik;
}

/** Kayıtlı tercihi bir kez yükler; hata olursa varsayılan (açık) kalır. */
export function sesTercihiniYukle(): Promise<void> {
  yuklendi ??= Storage.getItemAsync(SES_TERCIH_ANAHTARI)
    .then((v) => {
      if (v === '0') acik = false;
      else if (v === '1') acik = true;
      dinleyiciler.forEach((f) => f(acik));
    })
    .catch(() => {});
  return yuklendi;
}

export async function uygulamaSesleriniAyarla(deger: boolean): Promise<void> {
  acik = deger;
  dinleyiciler.forEach((f) => f(acik));
  try {
    await Storage.setItemAsync(SES_TERCIH_ANAHTARI, deger ? '1' : '0');
  } catch {
    // Kaydedilemezse bu oturumda geçerli kalır.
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
  yuklendi = null;
  dinleyiciler.clear();
}
