import { Hono } from 'hono';

import { currentUser, fail, type Ctx, type Env } from './auth';
import { hitWindow } from './throttle';

/** Uygulamanın çökme/hata raporları (POST /hata, API.md 10). */
export const HATA_PER_HOUR_PER_IP = 60;
export const HATA_MAX_BODY = 16 * 1024;
export const MESSAGE_MAX = 500;
export const STACK_MAX = 4000;
const SHORT_MAX = 64;
const PLATFORMS = ['android', 'ios', 'web'];

const clientIp = (c: Ctx) => c.req.header('CF-Connecting-IP') ?? 'bilinmiyor';

/** Metin değilse ya da boşsa null; değilse kırpılmış ve kısaltılmış metin. */
function text(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s ? s.slice(0, max) : null;
}

export function hataRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();

  r.post('/', async (c) => {
    const declared = Number(c.req.header('Content-Length') ?? NaN);
    if (Number.isFinite(declared) && declared > HATA_MAX_BODY) return c.json({ error: 'payload_too_large' }, 413);
    const raw = await c.req.text();
    if (raw.length > HATA_MAX_BODY) return c.json({ error: 'payload_too_large' }, 413);
    let b: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) b = parsed as Record<string, unknown>;
    } catch {
      b = {};
    }
    const message = text(b.message, MESSAGE_MAX);
    if (!message) return fail(c, 400, 'invalid_report');
    const kind = b.kind === 'fatal' ? 'fatal' : b.kind === 'error' || b.kind === undefined ? 'error' : null;
    if (!kind) return fail(c, 400, 'invalid_report');
    const platformRaw = text(b.platform, SHORT_MAX);
    const platform = platformRaw && PLATFORMS.includes(platformRaw) ? platformRaw : null;

    const t = now();
    const db = c.env.DB;
    const wait = await hitWindow(db, `hata:ip:${clientIp(c)}`, t, HATA_PER_HOUR_PER_IP, 60 * 60_000);
    if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);

    // Oturum isteğe bağlı: geçerliyse rapor kullanıcıya bağlanır, değilse anonim kalır.
    const cur = await currentUser(c, t).catch(() => null);
    await db
      .prepare(
        `INSERT INTO hata_kayitlari (id, created_at, app_version, platform, os_version, kind, message, stack, screen, user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        t,
        text(b.app_version, SHORT_MAX),
        platform,
        text(b.os_version, SHORT_MAX),
        kind,
        message,
        text(b.stack, STACK_MAX),
        text(b.screen, 200),
        cur?.user.id ?? null,
      )
      .run();
    return c.body(null, 204);
  });

  return r;
}
