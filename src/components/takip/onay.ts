import { Alert, Platform } from 'react-native';

/** Kısa onay sorusu: "Vazgeç" / onay düğmesi. Webde tarayıcının onay kutusu kullanılır. */
export function confirmAction(title: string, message: string, okLabel: string): Promise<boolean> {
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
