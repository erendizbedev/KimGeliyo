import { router, usePathname, type Href } from 'expo-router';
import { useEffect } from 'react';

import { bekleyenYoluAl, uygulamaAcikAyarla } from '@/lib/paylasim-baglantisi';

/**
 * Giriş yapılmamışken açılan davet bağlantısı (ör. /etkinlik/123): giriş yapılıp bu bölüm açılınca
 * o sayfaya gider. Uygulama zaten o sayfadaysa (giriş açıkken soğuk açılış) yalnızca bekleyeni siler.
 */
export function BekleyenBaglantiAcici() {
  const pathname = usePathname();

  useEffect(() => {
    uygulamaAcikAyarla(true);
    return () => uygulamaAcikAyarla(false);
  }, []);

  useEffect(() => {
    const yol = bekleyenYoluAl();
    if (yol && yol !== pathname) router.push(yol as Href);
  }, [pathname]);

  return null;
}
