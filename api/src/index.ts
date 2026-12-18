import { Hono } from 'hono';

import { accountRoutes, avatarRoutes, userStatsRoutes } from './account';
import { authRoutes, type Env } from './auth';
import { eventRoutes } from './events';
import { hataRoutes } from './hata';
import { geriBildirimRoutes } from './geri-bildirim';
import { meRoutes, userRoutes } from './people';

export type { Env } from './auth';

export function createApp(now: () => number = Date.now) {
  const app = new Hono<{ Bindings: Env }>();
  app.get('/health', (c) => c.json({ ok: true, service: 'kimgeliyo-api' }));
  app.route('/auth', authRoutes(now));
  app.route('/users', userRoutes(now));
  app.route('/users', userStatsRoutes(now));
  app.route('/me', meRoutes(now));
  app.route('/me', accountRoutes(now));
  app.route('/events', eventRoutes(now));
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

export default app;
