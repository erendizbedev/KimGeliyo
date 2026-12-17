import { Hono } from 'hono';

import { body, fail, type Env } from './auth';
import { authed } from './people';
import { hitWindow } from './throttle';

/** "Bize ulaşın" geri bildirimleri (POST /geri-bildirim, API.md 11). Yalnızca giriş yapmış kullanıcı. */
export const KONULAR = ['hata', 'eksik', 'fikir', 'diger'] as const;
export const GB_PER_DAY_PER_USER = 20;
export const GB_MESAJ_EN_AZ = 10;
export const GB_MESAJ_EN_COK = 1000;
const SHORT_MAX = 64;
const PLATFORMS = ['android', 'ios', 'web'];

function short(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s ? s.slice(0, SHORT_MAX) : null;
}

export function geriBildirimRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();
  const auth = authed(now);

  r.post(
    '/',
    auth(async (c, me, t) => {
      const b = await body(c);
      const konu = typeof b.konu === 'string' && (KONULAR as readonly string[]).includes(b.konu) ? b.konu : null;
      const mesaj = typeof b.mesaj === 'string' ? b.mesaj.trim() : '';
      if (!konu || mesaj.length < GB_MESAJ_EN_AZ || mesaj.length > GB_MESAJ_EN_COK) return fail(c, 400, 'invalid_feedback');
      const platformRaw = short(b.platform);
      const platform = platformRaw && PLATFORMS.includes(platformRaw) ? platformRaw : null;

      const db = c.env.DB;
      const wait = await hitWindow(db, `gb:user:${me.id}`, t, GB_PER_DAY_PER_USER, 24 * 60 * 60_000);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);

      await db
        .prepare(
          `INSERT INTO geri_bildirimler (id, created_at, user_id, konu, mesaj, app_version, platform, os_version)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(crypto.randomUUID(), t, me.id, konu, mesaj, short(b.app_version), platform, short(b.os_version))
        .run();
      return c.body(null, 204);
    }),
  );

  return r;
}
