import { router, usePathname, type Href } from 'expo-router';
import { useEffect } from 'react';

import { useAuth } from '@/lib/auth';
import { bekleyenYoluAl, uygulamaAcikAyarla } from '@/lib/paylasim-baglantisi';

/**
 * Giriş yapılmamışken açılan davet bağlantısı (ör. /etkinlik/123): giriş yapılıp bu bölüm açılınca
 * o sayfaya gider. Uygulama zaten o sayfadaysa (giriş açıkken soğuk açılış) yalnızca bekleyeni siler.
 */
export function BekleyenBaglantiAcici() {
  const pathname = usePathname();
  // Oturum doğrulanmadan beklenir: süresi dolmuşsa giriş ekranı açılır, bağlantı girişten sonraya kalır.
  const girisli = !!useAuth().session;

  useEffect(() => {
    if (!girisli) return;
    uygulamaAcikAyarla(true);
    return () => uygulamaAcikAyarla(false);
  }, [girisli]);

  useEffect(() => {
    if (!girisli) return;
    const yol = bekleyenYoluAl();
    if (yol && yol !== pathname) router.push(yol as Href);
  }, [girisli, pathname]);

  return null;
}
