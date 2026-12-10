import { describe, expect, it, jest } from '@jest/globals';

import { goBackOrHome, handleHardwareBack, isHomeRoute, type BackNavigator } from '@/lib/navigation';

function nav(canGoBack: boolean) {
  const n = { canGoBack: jest.fn(() => canGoBack), back: jest.fn(), replace: jest.fn() };
  return n as typeof n & BackNavigator;
}

describe('isHomeRoute', () => {
  it.each(['index', '(app)/index', '/index'])('%p ana ekran', (r: string) => {
    expect(isHomeRoute(r)).toBe(true);
  });
  it.each<string | null | undefined>([
    'profil',
    'sss',
    'sosyal-puan',
    'kimgeliyo',
    'premium',
    'etkinlik/[id]',
    'etkinlik/index',
    'yeni-etkinlik',
    'kisi/[id]',
    '',
    undefined,
    null,
  ])('%p iç sayfa', (r: string | null | undefined) => {
    expect(isHomeRoute(r)).toBe(false);
  });
});

describe('goBackOrHome', () => {
  it('geçmiş varsa bir önceki sayfaya döner', () => {
    const n = nav(true);
    expect(goBackOrHome(n)).toBe('back');
    expect(n.back).toHaveBeenCalledTimes(1);
    expect(n.replace).not.toHaveBeenCalled();
  });
  it('geçmiş yoksa ana ekrana gider', () => {
    const n = nav(false);
    expect(goBackOrHome(n)).toBe('home');
    expect(n.replace).toHaveBeenCalledWith('/');
    expect(n.back).not.toHaveBeenCalled();
  });
});

describe('handleHardwareBack', () => {
  it('ana ekranda sisteme bırakır (uygulamadan çıkış)', () => {
    const n = nav(false);
    expect(handleHardwareBack(true, n)).toBe(false);
    expect(n.replace).not.toHaveBeenCalled();
  });
  it('iç sayfada geçmiş varsa sisteme bırakır (normal geri)', () => {
    const n = nav(true);
    expect(handleHardwareBack(false, n)).toBe(false);
    expect(n.replace).not.toHaveBeenCalled();
  });
  it('iç sayfada geçmiş yoksa ana ekrana döndürür', () => {
    const n = nav(false);
    expect(handleHardwareBack(false, n)).toBe(true);
    expect(n.replace).toHaveBeenCalledWith('/');
  });
});
