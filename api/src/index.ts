import { Hono } from 'hono';

import { accountRoutes, avatarRoutes, userStatsRoutes } from './account';
import { authRoutes, type Env } from './auth';
import { davetRoutes } from './davet';
import { blockRoutes, myBlockRoutes, reportRoutes } from './engel';
import { eventRoutes } from './events';
import { hataRoutes } from './hata';
import { geriBildirimRoutes } from './geri-bildirim';
import { hesapSilRoutes } from './hesap-sil';
import { CAPSULE_CRON, runCapsules } from './kapsul';
import { meRoutes, userRoutes } from './people';
import { runSeries } from './series';

export type { Env } from './auth';

/** Android uygulaması /d/ bağlantılarını açabilsin (App Links doğrulaması; imza anahtarı parmak izi). */
const ASSETLINKS = [
  {
    relation: ['delegate_permission/common.handle_all_urls'],
    target: {
      namespace: 'android_app',
      package_name: 'com.kimgeliyo.app',
      sha256_cert_fingerprints: ['78:6D:4B:48:F4:10:E7:DC:72:5A:5B:BD:A9:18:D7:F4:7A:14:F6:00:8E:34:CB:ED:15:1E:CC:07:6F:D1:99:C0'],
    },
  },
];

export function createApp(now: () => number = Date.now) {
  const app = new Hono<{ Bindings: Env }>();
  app.get('/health', (c) => c.json({ ok: true, service: 'kimgeliyo-api' }));
  app.route('/auth', authRoutes(now));
  app.route('/users', userRoutes(now));
  app.route('/users', userStatsRoutes(now));
  app.route('/users', blockRoutes(now));
  app.route('/me', meRoutes(now));
  app.route('/me', myBlockRoutes(now));
  app.route('/me', accountRoutes(now));
  app.route('/events', eventRoutes(now));
  app.route('/reports', reportRoutes(now));
  app.route('/d', davetRoutes(now));
  app.route('/hesap-sil', hesapSilRoutes(now));
  app.get('/.well-known/assetlinks.json', (c) => c.json(ASSETLINKS, 200, { 'Cache-Control': 'public, max-age=3600' }));
  app.route('/avatars', avatarRoutes());
  app.route('/hata', hataRoutes(now));
  app.route('/geri-bildirim', geriBildirimRoutes(now));
  app.notFound((c) => c.json({ error: 'not_found' }, 404));
  app.onError((err, c) => {
    console.error(err);
    return c.json({ error: 'server_error' }, 500);
  });
  return app;
}

export const app = createApp();

export default {
  fetch: app.fetch,
  /** Saatlik işler (wrangler.jsonc triggers.crons): başı tekrarlayan etkinlik, buçuğu fotoğraf kapsülü. */
  async scheduled(event, env) {
    if (event.cron === CAPSULE_CRON) await runCapsules(env, Date.now());
    else await runSeries(env, Date.now());
  },
} satisfies ExportedHandler<Env>;
