import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Platform } from 'react-native';

import { DOKUNUSLAR, dokunus, type Dokunus } from '@/lib/dokunus';
import { staleKeys, TITRESIM_KEY } from '@/lib/session-store';
import { titresimAcikMi, titresimiAyarla, titresimTercihiniYukle } from '@/lib/titresim';

const mockSes = jest.fn((..._a: unknown[]) => {});
const mockAndroid = jest.fn(async (..._a: unknown[]) => {});
jest.mock('@/lib/ses', () => ({ sesCal: (...a: unknown[]) => mockSes(...a) }));
jest.mock('expo-haptics', () => ({
  AndroidHaptics: { Context_Click: 'context-click', Long_Press: 'long-press', Confirm: 'confirm', Reject: 'reject', Virtual_Key: 'virtual-key' },
  performAndroidHapticsAsync: (...a: unknown[]) => mockAndroid(...a),
}));

const bekle = () => new Promise((r) => setTimeout(r, 0));

describe('dokunus (ses + titreşim haritası)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    Platform.OS = 'android';
    mockAndroid.mockImplementation(async () => {});
    await titresimiAyarla(true, { setItem: async () => {} });
  });

  it('küçük dokunuşlar sessiz, yalnız titrer', () => {
    for (const an of ['hafif', 'uyari', 'eksik', 'tamam'] as Dokunus[]) dokunus(an);
    expect(mockSes).not.toHaveBeenCalled();
    expect(mockAndroid.mock.calls.map((c) => c[0])).toEqual(['context-click', 'long-press', 'reject', 'confirm']);
  });

  it('sonuç anlarında kendi sesi bir kez çalar', () => {
    dokunus('geliyorum');
    dokunus('oldu');
    expect(mockSes.mock.calls).toEqual([['geliyorum'], ['oldu']]);
    expect(Object.values(DOKUNUSLAR).filter((d) => 'ses' in d)).toHaveLength(6);
  });

  it('titreşim kapalıyken titremez ama ses çalar; tercih telefonda kalır', async () => {
    const depo = new Map<string, string>();
    await titresimiAyarla(false, { setItem: async (k, v) => void depo.set(k, v) });
    dokunus('olmadi');
    expect(mockAndroid).not.toHaveBeenCalled();
    expect(mockSes).toHaveBeenCalledWith('olmadi');
    await titresimiAyarla(true, { setItem: async () => {} });
    await titresimTercihiniYukle({ getItem: async (k) => depo.get(k) ?? null });
    expect(titresimAcikMi()).toBe(false);
    expect(staleKeys([TITRESIM_KEY, 'eski'])).toEqual(['eski']);
  });

  it('kayıtlı tercih yoksa ya da okunamazsa açık', async () => {
    await titresimTercihiniYukle({ getItem: async () => null });
    expect(titresimAcikMi()).toBe(true);
    await titresimTercihiniYukle({ getItem: async () => Promise.reject(new Error('depo')) });
    expect(titresimAcikMi()).toBe(true);
  });

  it('eski Android Confirm/Reject tanımazsa yedeğe geçer; hiçbir hata dışarı sızmaz', async () => {
    mockAndroid.mockImplementationOnce(async () => Promise.reject(new Error('desteklenmiyor')));
    dokunus('tamam');
    await bekle();
    expect(mockAndroid.mock.calls.map((c) => c[0])).toEqual(['confirm', 'virtual-key']);
    mockAndroid.mockImplementation(async () => Promise.reject(new Error('yok')));
    expect(() => dokunus('hafif')).not.toThrow();
    await bekle();
  });
});
