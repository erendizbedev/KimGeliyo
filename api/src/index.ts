import { Hono } from 'hono';

import { authRoutes, type Env } from './auth';
import { meRoutes, userRoutes } from './people';

export type { Env } from './auth';

export function createApp(now: () => number = Date.now) {
  const app = new Hono<{ Bindings: Env }>();
  app.get('/health', (c) => c.json({ ok: true, service: 'kimgeliyo-api' }));
  app.route('/auth', authRoutes(now));
  app.route('/users', userRoutes(now));
  app.route('/me', meRoutes(now));
  app.notFound((c) => c.json({ error: 'not_found' }, 404));
  app.onError((err, c) => {
    console.error(err);
    return c.json({ error: 'server_error' }, 500);
  });
  return app;
}

export const app = createApp();

export default app;
