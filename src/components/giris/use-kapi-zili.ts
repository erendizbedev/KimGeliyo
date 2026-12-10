import { useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect } from 'react';

const ZIL = require('@/assets/sounds/kapi-zili.mp3');

/** Ekran açıldığında kapı zilini bir kez çalar. */
export function useKapiZili(cal = true) {
  const oynatici = useAudioPlayer(ZIL);

  useEffect(() => {
    if (!cal) return;
    try {
      oynatici.seekTo(0);
      oynatici.play();
    } catch {
      // Web'de kullanıcı etkileşimi olmadan ses çalınamayabilir; sessizce geç.
    }
  }, [cal, oynatici]);
}

/** Dokununca kapı zilini baştan çalan fonksiyon döndürür. */
export function useZilCal() {
  const oynatici = useAudioPlayer(ZIL);
  return useCallback(() => {
    try {
      oynatici.seekTo(0);
      oynatici.play();
    } catch {
      // Ses çalınamazsa sessizce geç.
    }
  }, [oynatici]);
}
