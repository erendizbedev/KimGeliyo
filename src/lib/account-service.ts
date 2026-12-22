import { ApiError, createApiClient, isObj, type ApiClientDeps } from '@/lib/api-client';
import { parseStatsView, type StatsView } from '@/lib/badges';
import { parseEntitlement, type Entitlement } from '@/lib/entitlements';

/**
 * Hesap verileri Kim Geliyo? sunucusunda (api/API.md 6): Premium ve aylık hak, sosyal puan ve
 * rozetler, ayarlar. Telefonda saklanmaz.
 */

export type AppSettings = {
  /** "Uygulama sesleri" (ses-tercih.ts). */
  app_sounds: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = { app_sounds: true };

function parseSettings(res: unknown): AppSettings {
  const s = isObj(res) && isObj(res.settings) ? res.settings : null;
  if (!s) throw new ApiError('server_unavailable');
  return { app_sounds: s.app_sounds !== false };
}

export interface AccountService {
  /** Premium durumu ve bu ayki etkinlik hakkı. */
  getEntitlement(): Promise<Entitlement>;
  /** Benim puanım ve rozetlerim. */
  getMyStats(): Promise<StatsView>;
  /** Başkasının puanı; profili gizliyse ApiError('profile_hidden'). */
  getUserStats(userId: string): Promise<StatsView>;
  getSettings(): Promise<AppSettings>;
  updateSettings(patch: Partial<AppSettings>): Promise<AppSettings>;
  /** Telefon bildirimi (push) anahtarını bu hesaba kaydeder (PUT /me/push-token). `channel`: bu sürümün Android kanalı (eski sunucu yok sayar). */
  savePushToken(token: string, platform: string, channel: string): Promise<void>;
  /** Çıkışta bu telefonun push anahtarını siler (DELETE /me/push-token). */
  deletePushToken(token: string): Promise<void>;
  /**
   * Tek kullanımlık Premium kodu (POST /me/premium-code). expiresAt null = ömür boyu.
   * Hatalar: invalid_code, code_used, too_many_attempts.
   */
  redeemPremiumCode(code: string): Promise<{ expiresAt: number | null }>;
}

/** Kod alanı biçimi: büyük harf, yalnızca kod harfleri, KG-XXXX-XXXX-XXXX (sunucuyla aynı alfabe). */
export const PREMIUM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function formatPremiumCodeInput(text: string): string {
  let s = text.toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (s.startsWith('KG')) s = s.slice(2);
  s = [...s].filter((ch) => PREMIUM_CODE_ALPHABET.includes(ch)).join('').slice(0, 12);
  const parts = s.match(/.{1,4}/g) ?? [];
  return parts.length ? `KG-${parts.join('-')}` : '';
}
export const isPremiumCodeComplete = (formatted: string) => /^KG-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(formatted);

export function createAccountService(deps: ApiClientDeps): AccountService {
  const api = createApiClient(deps);

  function stats(res: unknown): StatsView {
    const v = parseStatsView(res);
    if (!v) throw new ApiError('server_unavailable');
    return v;
  }

  return {
    async getEntitlement() {
      const e = parseEntitlement(await api.request('GET', '/me/entitlement'));
      if (!e) throw new ApiError('server_unavailable');
      return e;
    },

    async getMyStats() {
      return stats(await api.request('GET', '/me/stats'));
    },

    async getUserStats(userId) {
      return stats(await api.request('GET', `/users/${encodeURIComponent(userId)}/stats`));
    },

    async getSettings() {
      return parseSettings(await api.request('GET', '/me/settings'));
    },

    async updateSettings(patch) {
      return parseSettings(await api.request('PATCH', '/me/settings', patch));
    },

    async savePushToken(token, platform, channel) {
      await api.request('PUT', '/me/push-token', { token, platform, channel });
    },

    async redeemPremiumCode(code) {
      const res = await api.request('POST', '/me/premium-code', { code });
      if (!isObj(res) || res.premium !== true) throw new ApiError('server_unavailable');
      return { expiresAt: typeof res.expires_at === 'number' ? res.expires_at : null };
    },

    async deletePushToken(token) {
      await api.request('DELETE', '/me/push-token', { token });
    },
  };
}
