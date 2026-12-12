import { createAccountService } from '@/lib/account-service';
import { API_BASE_URL, API_TIMEOUT_MS } from '@/lib/api-config';
import { deviceStore, getToken } from '@/lib/auth-backend';
import { createKimGeliyoService } from '@/lib/kimgeliyo-service';
import { createPeopleService } from '@/lib/people-service';
import { notifySessionExpired } from '@/lib/session-store';

/**
 * Kim Geliyo? sunucusuna bağlı servisler (api/API.md). Hepsi oturum anahtarıyla çalışır;
 * sunucu 401 dönerse uygulama oturumu kapatır. Telefonda veri saklanmaz.
 */
const common = {
  baseUrl: API_BASE_URL,
  timeoutMs: API_TIMEOUT_MS,
  fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init),
  getToken,
  onUnauthorized: notifySessionExpired,
};

/** Etkinlikler, yanıtlar, yoklama, yorumlar ve tepkiler. */
export const kimGeliyoService = createKimGeliyoService(common);

/** Premium ve aylık hak, sosyal puan ve rozetler, ayarlar. */
export const accountService = createAccountService(common);

/** Kişi arama, takip istekleri ve bildirimler. */
export const peopleService = createPeopleService({
  baseUrl: API_BASE_URL,
  timeoutMs: API_TIMEOUT_MS,
  store: deviceStore,
  fetch: (input, init) => fetch(input, init),
  onUnauthorized: notifySessionExpired,
});
