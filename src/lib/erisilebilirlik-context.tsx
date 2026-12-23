import { router, usePathname, type Href } from 'expo-router';
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { arayuzSurumu, arayuzTercihiniAyarla } from '@/lib/arayuz-olcegi';
import { depodanHemenOku, deviceStore } from '@/lib/auth-backend';
import {
  tercihiCoz,
  tercihiKaydet,
  tercihiYukle,
  VARSAYILAN_TERCIH,
  YAZI_BOYUTU_CARPANI,
  type ErisilebilirlikTercihi,
  type YaziBoyutu,
} from '@/lib/erisilebilirlik';
import { ERISILEBILIRLIK_KEY } from '@/lib/session-store';

type ErisilebilirlikDegeri = ErisilebilirlikTercihi & {
  /** Geçerli yazı çarpanı (1 / 1.15 / 1.3). */
  yaziCarpani: number;
  setYaziBoyutu: (b: YaziBoyutu) => void;
  setYuksekKontrast: (acik: boolean) => void;
  /** Tercih her değiştiğinde artar (ağaç bu anahtarla yeniden kurulur). */
  surum: number;
};

const ErisilebilirlikContext = createContext<ErisilebilirlikDegeri>({
  ...VARSAYILAN_TERCIH,
  yaziCarpani: 1,
  setYaziBoyutu: () => undefined,
  setYuksekKontrast: () => undefined,
  surum: 0,
});

/** Ayarlar ekranı ve gerekirse diğer bileşenler: tercihi oku / değiştir. */
export const useErisilebilirlik = () => useContext(ErisilebilirlikContext);

function uygula(t: ErisilebilirlikTercihi) {
  arayuzTercihiniAyarla({ yaziCarpani: YAZI_BOYUTU_CARPANI[t.yaziBoyutu], yuksekKontrast: t.yuksekKontrast });
}

/** Açılışta tercihi ilk çizimden önce okur ve uygular; hemen okunamadıysa null (sonradan okunur). */
function ilkTercih(): ErisilebilirlikTercihi | null {
  const metin = depodanHemenOku(ERISILEBILIRLIK_KEY);
  if (metin === undefined) return null;
  const t = tercihiCoz(metin);
  uygula(t);
  return t;
}

/**
 * Kök sağlayıcı (src/app/_layout.tsx). Açılışta tercihi telefondan okur ve uygular; okunana dek hiçbir şey çizmez
 * (telefonda beklemeden okunur, yazı bir an küçük görünmez). Tercih değişince kalıcı yazar, ölçeği/renkleri günceller
 * ve `surum`'u artırır: ErisilebilirlikAgaci içini yeniden kurar (StyleSheet stilleri yeni değerlerle hesaplanır), sonra açık olan sayfaya geri dönülür.
 */
export function ErisilebilirlikProvider({ children }: { children: ReactNode }) {
  const [tercih, setTercih] = useState(ilkTercih);
  const [okundu] = useState(() => tercih !== null);
  const [surum, setSurum] = useState(arayuzSurumu);
  const pathname = usePathname();
  const yol = useRef(pathname);
  const donulecek = useRef<string | null>(null);

  useEffect(() => {
    yol.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (okundu) return;
    let acik = true;
    void tercihiYukle(deviceStore).then((t) => {
      if (!acik) return;
      uygula(t);
      setSurum(arayuzSurumu());
      setTercih(t);
    });
    return () => {
      acik = false;
    };
  }, [okundu]);

  // Ağaç yeniden kurulunca kullanıcı bulunduğu sayfada (ör. Ayarlar) kalsın.
  useEffect(() => {
    const hedef = donulecek.current;
    if (!hedef) return;
    donulecek.current = null;
    const t = setTimeout(() => {
      try {
        router.navigate(hedef as Href);
      } catch {
        // Gezinti hazır değilse ana sayfada kalır.
      }
    }, 0);
    return () => clearTimeout(t);
  }, [surum]);

  const degistir = useCallback(
    (kismi: Partial<ErisilebilirlikTercihi>) => {
      const once = tercih ?? VARSAYILAN_TERCIH;
      const yeni = { ...once, ...kismi };
      if (yeni.yaziBoyutu === once.yaziBoyutu && yeni.yuksekKontrast === once.yuksekKontrast) return;
      uygula(yeni);
      void tercihiKaydet(deviceStore, yeni);
      if (yol.current && yol.current !== '/') donulecek.current = yol.current;
      setTercih(yeni);
      setSurum(arayuzSurumu());
    },
    [tercih],
  );

  const deger = useMemo<ErisilebilirlikDegeri>(
    () => ({
      ...(tercih ?? VARSAYILAN_TERCIH),
      yaziCarpani: YAZI_BOYUTU_CARPANI[(tercih ?? VARSAYILAN_TERCIH).yaziBoyutu],
      setYaziBoyutu: (yaziBoyutu) => degistir({ yaziBoyutu }),
      setYuksekKontrast: (yuksekKontrast) => degistir({ yuksekKontrast }),
      surum,
    }),
    [tercih, surum, degistir],
  );

  if (!tercih) return null;
  return <ErisilebilirlikContext value={deger}>{children}</ErisilebilirlikContext>;
}

/**
 * Tercih değişince içini yeniden kurar (bütün ekranlar yeni yazı boyu ve renklerle çizilir).
 * Kök layout'ta yalnız gezinti ağacının çevresine konur; oturum (AuthProvider) yeniden kurulmaz.
 */
export function ErisilebilirlikAgaci({ children }: { children: ReactNode }) {
  const { surum } = useErisilebilirlik();
  return <Fragment key={surum}>{children}</Fragment>;
}
