import { authErrorMessage } from '@/lib/errors';

/**
 * Kim Geliyo? sunucusuna (api.kimgeliyo.com) giden istekler: oturum anahtarı, zaman aşımı ve
 * hata çevirisi tek yerde. Sözleşme: api/API.md (alanlar snake_case, zamanlar unix ms).
 */

export type ApiClientDeps = {
  baseUrl: string;
  fetch: typeof fetch;
  /** Telefondaki oturum anahtarı; yoksa null (istek gönderilmez, 'not_signed_in'). */
  getToken: () => Promise<string | null>;
  /** Sunucu 401 dönünce (oturum düşmüş): uygulama oturumu kapatır. */
  onUnauthorized?: () => void;
  timeoutMs?: number;
  /**
   * Yalnızca GET için yeniden deneme beklemeleri (ms); uzunluğu ek deneme sayısıdır. Varsayılan
   * [300, 1200]: toplam 3 deneme. Bağlantı hatası, 5xx ve 429'da denenir; zaman aşımında denenmez.
   */
  retryDelaysMs?: number[];
  /** Testler için: bekleme ve rastgelelik (titreşim). */
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
};

/**
 * Sunucu ya da bağlantı hatası. `code` sunucunun hata kodudur (ör. 'event_not_found',
 * 'monthly_limit_reached'); bağlantıda 'network_error' / 'timeout', anlaşılmayan cevapta
 * 'server_unavailable'. Sunucunun 'too_many_attempts' kodu burada 'too_many_requests' olur
 * (giriş ekranındaki "hatalı deneme" metniyle karışmasın). `message` Türkçe, kullanıcıya gösterilir.
 */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly retryAfterMs?: number;
  /** 'monthly_limit_reached' için: hakkın yenileneceği an (unix ms). */
  readonly resetsAt?: number;
  /** Sınır hataları için (type_month_limit_reached, open_event_cap_reached, daily_invite_limit_reached). */
  readonly limit?: number;
  readonly reason?: string;
  readonly month?: string;
  constructor(
    code: string,
    opts: { status?: number; retryAfterMs?: number; resetsAt?: number; limit?: number; reason?: string; month?: string } = {},
  ) {
    super(authErrorMessage({ code, retryAfterMs: opts.retryAfterMs, resetsAt: opts.resetsAt, limit: opts.limit, reason: opts.reason }));
    this.name = 'ApiError';
    this.code = code;
    this.status = opts.status ?? 0;
    this.retryAfterMs = opts.retryAfterMs;
    this.resetsAt = opts.resetsAt;
    this.limit = opts.limit;
    this.reason = opts.reason;
    this.month = opts.month;
  }
}

/** Bağlantı kurulamadı ya da sunucu cevap vermedi mi? ("Tekrar dene" gösterilir.) */
export function isOfflineError(e: unknown): boolean {
  return e instanceof ApiError && (e.code === 'network_error' || e.code === 'timeout' || e.code === 'server_unavailable');
}

export function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

export type ApiClient = {
  request<T>(method: string, path: string, body?: unknown): Promise<T>;
};

/** 429'da sunucunun istediği bekleme bundan uzunsa yeniden denenmez (hata hemen gösterilir). */
const MAX_RETRY_AFTER_MS = 5_000;
const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Yeniden denemeye değer mi? Yalnızca geçici hatalar: bağlantı, 5xx (bozuk cevap dahil), 429. */
function isTransient(e: unknown): e is ApiError {
  if (!(e instanceof ApiError)) return false;
  if (e.code === 'network_error') return true;
  if (e.status === 429) return e.retryAfterMs === undefined || e.retryAfterMs <= MAX_RETRY_AFTER_MS;
  return e.status >= 500;
}

export function createApiClient(deps: ApiClientDeps): ApiClient {
  const base = deps.baseUrl.replace(/\/+$/, '');
  const timeoutMs = deps.timeoutMs ?? 15_000;
  const retryDelays = deps.retryDelaysMs ?? [300, 1200];
  const sleep = deps.sleep ?? defaultSleep;
  const random = deps.random ?? Math.random;

  /** Tek deneme. */
  const single: ApiClient = {
    async request<T>(method: string, path: string, body?: unknown): Promise<T> {
      const token = await deps.getToken();
      if (!token) throw new ApiError('not_signed_in', { status: 401 });
      const headers: Record<string, string> = { Accept: 'application/json', Authorization: `Bearer ${token}` };
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
      let res: Response;
      try {
        res = await deps.fetch(`${base}${path}`, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
      } catch {
        throw new ApiError(timedOut ? 'timeout' : 'network_error');
      } finally {
        clearTimeout(timer);
      }
      let data: unknown = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (res.ok) return data as T;

      const err = isObj(data) ? data : {};
      const raw = typeof err.error === 'string' ? err.error : '';
      let code: string;
      if (res.status === 401) code = 'not_signed_in';
      else if (raw === 'too_many_attempts') code = 'too_many_requests';
      else if (!raw || raw === 'server_error' || raw === 'not_found' || res.status >= 500) code = 'server_unavailable';
      else code = raw;
      let retryAfterMs = typeof err.retryAfterMs === 'number' ? err.retryAfterMs : undefined;
      if (retryAfterMs === undefined && res.status === 429) {
        const sec = Number(res.headers?.get?.('Retry-After') ?? NaN);
        if (Number.isFinite(sec) && sec >= 0) retryAfterMs = sec * 1000;
      }
      const resetsAt = typeof err.resets_at === 'number' ? err.resets_at : undefined;
      // Yalnızca isteği gönderen oturum hâlâ açıksa kapatılır (bu arada çıkış yapıp yeniden giren
      // kişinin yeni oturumu eski bir isteğin 401'iyle kapanmasın).
      if (code === 'not_signed_in' && (await deps.getToken().catch(() => null)) === token) deps.onUnauthorized?.();
      const limit = typeof err.limit === 'number' ? err.limit : undefined;
      const reason = typeof err.reason === 'string' ? err.reason : undefined;
      const month = typeof err.month === 'string' ? err.month : undefined;
      throw new ApiError(code, { status: res.status, retryAfterMs, resetsAt, limit, reason, month });
    },
  };

  return {
    async request<T>(method: string, path: string, body?: unknown): Promise<T> {
      // Yalnızca GET tekrarlanabilir: POST/PUT/PATCH/DELETE iki kez işlenmesin diye asla yeniden denenmez.
      if (method.toUpperCase() !== 'GET') return single.request<T>(method, path, body);
      for (let attempt = 0; ; attempt++) {
        try {
          return await single.request<T>(method, path, body);
        } catch (e) {
          if (attempt >= retryDelays.length || !isTransient(e)) throw e;
          // Üstel bekleme ±%20 titreşimle; 429'da sunucunun istediği süreden az beklenmez.
          await sleep(Math.max(retryDelays[attempt] * (0.8 + 0.4 * random()), e.retryAfterMs ?? 0));
        }
      }
    },
  };
}
