import { useAudioPlayer } from 'expo-audio';
import { useEffect } from 'react';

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
