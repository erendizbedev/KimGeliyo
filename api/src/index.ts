import { Hono } from 'hono';

export type Env = {
  DB: D1Database;
};

export const app = new Hono<{ Bindings: Env }>();

app.get('/health', (c) => c.json({ ok: true, service: 'kimgeliyo-api' }));

export default app;
