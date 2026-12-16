import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { API_BASE_URL } from '@/lib/api-config';

/**
 * Çökme ve hata raporu: Kim Geliyo? sunucusuna (POST /hata, API.md 10) gönderilir.
 * Hiçbir zaman hata fırlatmaz, uygulamayı bekletmez. Aynı oturumda aynı hata bir kez,
 * toplamda en çok RAPOR_SINIRI rapor gider. Geliştirmede ve web'de gönderilmez.
 */

export const RAPOR_SINIRI = 20;
/** Ölümcül hatada uygulama kapanmadan önce raporun gitmesi için en çok bu kadar beklenir. */
export const RAPOR_BEKLEME_MS = 2000;

export type RaporSecenek = { fatal?: boolean; screen?: string };

export type HataRaporuDeps = {
  baseUrl: string;
  fetch: typeof fetch;
  /** Oturum anahtarı (varsa rapor hesaba bağlanır); yoksa null. */
  getToken: () => Promise<string | null>;
  appVersion: string;
  platform: string;
  osVersion: string;
  enabled: boolean;
  timeoutMs?: number;
};

function parcala(error: unknown): { message: string; stack?: string } {
  if (error instanceof Error) {
    const name = error.name && error.name !== 'Error' ? `${error.name}: ` : '';
    return { message: `${name}${error.message || '(mesaj yok)'}`, stack: error.stack };
  }
  if (typeof error === 'string') return { message: error };
  try {
    return { message: JSON.stringify(error) ?? String(error) };
  } catch {
    return { message: String(error) };
  }
}

export function createHataRaporcu(deps: HataRaporuDeps) {
  const gorulen = new Set<string>();
  let gonderilen = 0;
  let sonEkran: string | undefined;

  async function gonder(body: Record<string, unknown>) {
    const timeoutMs = deps.timeoutMs ?? RAPOR_BEKLEME_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const token = await deps.getToken().catch(() => null);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      await deps.fetch(`${deps.baseUrl.replace(/\/+$/, '')}/hata`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      // Rapor gidemediyse sessizce geç.
    } finally {
      clearTimeout(timer);
    }
  }

  /** Raporu gönderir; gönderildiğinde ya da zaman aşımında biter, asla reddedilmez. */
  function report(error: unknown, opts: RaporSecenek = {}): Promise<void> {
    try {
      if (!deps.enabled) return Promise.resolve();
      const { message, stack } = parcala(error);
      const kind = opts.fatal ? 'fatal' : 'error';
      const anahtar = `${kind}|${message}`;
      if (gorulen.has(anahtar) || gonderilen >= RAPOR_SINIRI) return Promise.resolve();
      gorulen.add(anahtar);
      gonderilen += 1;
      return gonder({
        kind,
        message: message.slice(0, 500),
        stack: stack?.slice(0, 4000),
        screen: opts.screen ?? sonEkran,
        app_version: deps.appVersion,
        platform: deps.platform,
        os_version: deps.osVersion,
      });
    } catch {
      return Promise.resolve();
    }
  }

  return {
    report,
    /** Son açılan ekran (yol); raporda ekran verilmezse bu yazılır. */
    setEkran(path: string | undefined) {
      sonEkran = path;
    },
  };
}

const raporcu = createHataRaporcu({
  baseUrl: API_BASE_URL,
  fetch: (input, init) => fetch(input, init),
  // Geç yüklenir: hata raporu oturum katmanını açılışta yüklemesin.
  getToken: () => import('@/lib/auth-backend').then((m) => m.getToken()),
  appVersion: Constants.expoConfig?.version ?? '',
  platform: Platform.OS,
  osVersion: String(Platform.Version ?? ''),
  enabled: !__DEV__ && Platform.OS !== 'web',
});

export const report = raporcu.report;
export const setEkran = raporcu.setEkran;

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsLike = { getGlobalHandler(): GlobalHandler; setGlobalHandler(h: GlobalHandler): void };

let kuruldu = false;

/**
 * React Native'in genel hata yakalayıcısını sarar: önce rapor, sonra eski yakalayıcı.
 * Ölümcül hatada rapor en çok RAPOR_BEKLEME_MS beklenir (uygulama kapanmadan gitsin).
 */
export function kurHataYakalayici(eu?: ErrorUtilsLike, rapor: typeof report = report): void {
  const utils = eu ?? (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (!utils || (kuruldu && !eu)) return;
  if (!eu) kuruldu = true;
  const onceki = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    let bitti = false;
    let zamanlayici: ReturnType<typeof setTimeout> | undefined;
    const devam = () => {
      if (bitti) return;
      bitti = true;
      if (zamanlayici) clearTimeout(zamanlayici);
      onceki?.(error, isFatal);
    };
    if (!isFatal) {
      rapor(error, { fatal: false }).catch(() => {});
      devam();
      return;
    }
    zamanlayici = setTimeout(devam, RAPOR_BEKLEME_MS + 200);
    rapor(error, { fatal: true }).then(devam, devam);
  });
}
