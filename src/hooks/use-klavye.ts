import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, TextInput, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';

import { KLAVYE_BOSLUGU, kutuBuAlandaMi, odakKaydirmasi } from '@/lib/klavye';

/** Klavye ekranda mı? */
export function useKlavyeAcik(): boolean {
  const [acik, setAcik] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const goster = Keyboard.addListener('keyboardDidShow', () => setAcik(true));
    const gizle = Keyboard.addListener('keyboardDidHide', () => setAcik(false));
    return () => {
      goster.remove();
      gizle.remove();
    };
  }, []);
  return acik;
}

/**
 * Klavye açılınca odaktaki yazı kutusunu bu ScrollView içinde klavyenin üstüne kaydırır.
 * Dönen `ref`, `onScroll` ve `scrollEventThrottle` ScrollView'a verilir.
 * Kutu başka bir kaydırma alanındaysa (ör. açık bir alt pencerede) dokunmaz.
 * Android'de yeni pencereler kenardan kenara çizildiği için klavye pencereyi küçültmez;
 * alanı KeyboardAvoidingView (behavior="padding") daraltır, bu kanca da kutuyu görünür alana getirir.
 */
export function useKlavyeKaydirma({ onScroll, bosluk = KLAVYE_BOSLUGU }: { onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void; bosluk?: number } = {}) {
  const ref = useRef<ScrollViewInstance>(null);
  const kaydirma = useRef(0);
  const klavyeUst = useRef<number | null>(null);

  const odagaKaydir = useCallback(() => {
    const scroll = ref.current;
    const icerik = scroll?.getInnerViewRef();
    const girdi = TextInput.State.currentlyFocusedInput();
    if (!scroll || !icerik || !girdi || klavyeUst.current == null) return;
    girdi.measureLayout(
      icerik,
      (_x, y, _w, h) => {
        girdi.measureInWindow((_gx, girdiPencereUst) => {
          scroll.measureInWindow((_ax, alanUst, _aw, alanYukseklik) => {
            // Kutu başka bir pencerede (ör. açık alt pencerede) ise bu sayfayı kaydırma.
            if (!kutuBuAlandaMi({ alanUst, kaydirma: kaydirma.current, girdiIcerikUst: y, girdiPencereUst })) return;
            const hedef = odakKaydirmasi({
              girdiUst: y,
              girdiYukseklik: h,
              kaydirma: kaydirma.current,
              alanUst,
              alanYukseklik,
              klavyeUst: klavyeUst.current,
              bosluk,
            });
            if (hedef != null) scroll.scrollTo({ y: hedef, animated: true });
          });
        });
      },
      () => {
        // Odaktaki kutu bu kaydırma alanının içinde değil (ölçülemedi).
      },
    );
  }, [bosluk]);

  useEffect(() => {
    klavyeUst.current = Keyboard.isVisible() ? (Keyboard.metrics()?.screenY ?? null) : null;
    let zamanlayici: ReturnType<typeof setTimeout> | undefined;
    const goster = Keyboard.addListener('keyboardDidShow', (e) => {
      klavyeUst.current = e.endCoordinates.screenY;
      clearTimeout(zamanlayici);
      // KeyboardAvoidingView boşluğu yerleşsin, sonra ölç.
      zamanlayici = setTimeout(odagaKaydir, 120);
    });
    const gizle = Keyboard.addListener('keyboardDidHide', () => {
      klavyeUst.current = null;
      clearTimeout(zamanlayici);
    });
    return () => {
      clearTimeout(zamanlayici);
      goster.remove();
      gizle.remove();
    };
  }, [odagaKaydir]);

  const kaydirildi = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      kaydirma.current = e.nativeEvent.contentOffset.y;
      onScroll?.(e);
    },
    [onScroll],
  );

  return { ref, onScroll: kaydirildi, scrollEventThrottle: 16, odagaKaydir };
}
