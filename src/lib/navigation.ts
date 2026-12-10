/** Üst çubuk ve geri tuşu kuralları (arayüzden bağımsız, test edilebilir). */

/**
 * Ana ekran mı? Ekranın kendi rota adına bakılır (genel adres çubuğuna değil):
 * yığında arkada duran ana ekran, üstte iç sayfa açıkken de "ana ekran" kalır.
 */
export function isHomeRoute(routeName: string | null | undefined): boolean {
  if (!routeName) return false;
  // "index", "(app)/index" gibi: yalnızca grup adları ve "index" içeriyorsa ana ekrandır.
  const parts = routeName.split('?')[0].split('/').filter(Boolean);
  return parts.length > 0 && parts.at(-1) === 'index' && parts.every((s) => s === 'index' || /^\(.+\)$/.test(s));
}

export type BackNavigator = {
  canGoBack: () => boolean;
  back: () => void;
  replace: (href: '/') => void;
};

/**
 * Geri git: geçmiş varsa bir önceki sayfaya, yoksa (ör. linkle doğrudan açıldıysa)
 * ana ekrana döner. Uygulama hiçbir iç sayfada "çıkmaz"a girmez.
 */
export function goBackOrHome(nav: BackNavigator): 'back' | 'home' {
  if (nav.canGoBack()) {
    nav.back();
    return 'back';
  }
  nav.replace('/');
  return 'home';
}

/**
 * Android sistem geri tuşu: iç sayfada geçmiş yoksa ana ekrana döndür (true = olayı yakaladık).
 * Ana ekranda ya da geçmiş varken sistemin kendi davranışı çalışır (false).
 */
export function handleHardwareBack(isHome: boolean, nav: BackNavigator): boolean {
  if (isHome || nav.canGoBack()) return false;
  nav.replace('/');
  return true;
}
