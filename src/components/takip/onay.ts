import { Alert, Platform } from 'react-native';

/** Uygulamanın onay penceresine giden soru (OnayPenceresi çizer). */
export type OnaySorusu = { baslik: string; metin: string; onay: string; bitir: (evet: boolean) => void };

let pencere: ((s: OnaySorusu) => void) | null = null;

/** OnayPenceresi ekrana gelince kendini kaydeder; dönen işlev kaydı siler. */
export function onayPenceresiKaydet(goster: (s: OnaySorusu) => void): () => void {
  pencere = goster;
  return () => {
    if (pencere === goster) pencere = null;
  };
}

/**
 * Kısa onay sorusu: "Vazgeç" / onay düğmesi. Bütün silme, çıkma ve vazgeçme soruları buradan sorulur (tek görünüm).
 * Pencere henüz yoksa (ör. açılış) sistem uyarısı, webde tarayıcının onay kutusu kullanılır.
 */
export function confirmAction(title: string, message: string, okLabel: string): Promise<boolean> {
  if (pencere) {
    const goster = pencere;
    return new Promise((bitir) => goster({ baslik: title, metin: message, onay: okLabel, bitir }));
  }
  if (Platform.OS === 'web') {
    const ok = typeof globalThis.confirm === 'function' ? globalThis.confirm(`${title}\n\n${message}`) : true;
    return Promise.resolve(ok);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Vazgeç', style: 'cancel', onPress: () => resolve(false) },
        { text: okLabel, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
