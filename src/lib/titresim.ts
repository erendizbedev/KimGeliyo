import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import type { KeyValueStore } from '@/lib/session-store';
import { TITRESIM_KEY } from '@/lib/session-store';

/** hafif: geri, oklar, seçim · orta: uyarı, silme · basari: iş oldu · hata: olmadı. */
export type TitresimTuru = 'hafif' | 'orta' | 'basari' | 'hata';

/**
 * Android'in kendi dokunuş titreşimleri (telefonun titreşim ayarına uyar). `yedek`: eski Android (11 öncesi)
 * Confirm/Reject'i tanımaz, o zaman bütün sürümlerde olan tür kullanılır.
 */
const ANDROID: Record<TitresimTuru, { tur: Haptics.AndroidHaptics; yedek?: Haptics.AndroidHaptics }> = {
  hafif: { tur: Haptics.AndroidHaptics.Context_Click },
  orta: { tur: Haptics.AndroidHaptics.Long_Press },
  basari: { tur: Haptics.AndroidHaptics.Confirm, yedek: Haptics.AndroidHaptics.Virtual_Key },
  hata: { tur: Haptics.AndroidHaptics.Reject, yedek: Haptics.AndroidHaptics.Long_Press },
};

async function calistir(tur: TitresimTuru): Promise<void> {
  if (Platform.OS === 'android') {
    const { tur: asil, yedek } = ANDROID[tur];
    try {
      await Haptics.performAndroidHapticsAsync(asil);
    } catch {
      if (yedek) await Haptics.performAndroidHapticsAsync(yedek);
    }
  } else if (Platform.OS === 'ios') {
    if (tur === 'basari') await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (tur === 'hata') await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    else await Haptics.impactAsync(tur === 'hafif' ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
  }
}

/** "Titreşim" ayarı (varsayılan açık). Telefona özgü bir tercih: bu telefonda saklanır, sunucuya gitmez. */
let acik = true;
const dinleyiciler = new Set<(acik: boolean) => void>();

export function titresimAcikMi(): boolean {
  return acik;
}

export function titresimeAboneOl(f: (acik: boolean) => void): () => void {
  dinleyiciler.add(f);
  return () => {
    dinleyiciler.delete(f);
  };
}

function yaz(deger: boolean) {
  acik = deger;
  dinleyiciler.forEach((f) => f(acik));
}

/** Uygulama açılırken bir kez okunur; okunamazsa açık kalır. */
export async function titresimTercihiniYukle(depo: Pick<KeyValueStore, 'getItem'>): Promise<void> {
  try {
    yaz((await depo.getItem(TITRESIM_KEY)) !== '0');
  } catch {
    // Okunamadı: varsayılan (açık).
  }
}

export async function titresimiAyarla(deger: boolean, depo: Pick<KeyValueStore, 'setItem'>): Promise<void> {
  yaz(deger);
  await depo.setItem(TITRESIM_KEY, deger ? '1' : '0').catch(() => {});
}

/** Titretir. Asla hata fırlatmaz, ana akışı beklemez; ayar kapalıysa bir şey yapmaz. */
export function titret(tur: TitresimTuru): void {
  if (!acik) return;
  void calistir(tur).catch(() => {});
}
