import { Hono } from 'hono';

import { bytesToBase64, decodeBase64, isJpeg } from './account';
import { body, fail, type Env } from './auth';
import { authed } from './people';
import { hitWindow } from './throttle';

/** "Bize ulaşın" geri bildirimleri (POST /geri-bildirim, API.md 11). Yalnızca giriş yapmış kullanıcı. */
export const KONULAR = ['hata', 'eksik', 'fikir', 'diger'] as const;
export const GB_PER_DAY_PER_USER = 20;
export const GB_MESAJ_EN_AZ = 10;
export const GB_MESAJ_EN_COK = 1000;
/** Ekran görüntüsü: tek JPEG, en çok 400 KB (uygulama 1280 px'e küçültüp sıkıştırır). */
export const GB_EK_MAX_BYTES = 400 * 1024;
/** Ek dahil gövde sınırı (base64 4/3 büyür). */
export const GB_MAX_BODY = Math.ceil((GB_EK_MAX_BYTES * 4) / 3) + 8 * 1024;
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
      const declared = Number(c.req.header('Content-Length') ?? NaN);
      if (Number.isFinite(declared) && declared > GB_MAX_BODY) return c.json({ error: 'payload_too_large' }, 413);
      const b = await body(c);
      const konu = typeof b.konu === 'string' && (KONULAR as readonly string[]).includes(b.konu) ? b.konu : null;
      const mesaj = typeof b.mesaj === 'string' ? b.mesaj.trim() : '';
      if (!konu || mesaj.length < GB_MESAJ_EN_AZ || mesaj.length > GB_MESAJ_EN_COK) return fail(c, 400, 'invalid_feedback');
      let ek: Uint8Array | null = null;
      if (b.ek !== undefined && b.ek !== null) {
        if (typeof b.ek !== 'string' || b.ek.length > GB_MAX_BODY) return fail(c, 400, 'invalid_image');
        ek = decodeBase64(b.ek);
        if (!ek || !isJpeg(ek) || ek.length > GB_EK_MAX_BYTES) return fail(c, 400, 'invalid_image');
      }
      const platformRaw = short(b.platform);
      const platform = platformRaw && PLATFORMS.includes(platformRaw) ? platformRaw : null;

      const db = c.env.DB;
      const wait = await hitWindow(db, `gb:user:${me.id}`, t, GB_PER_DAY_PER_USER, 24 * 60 * 60_000);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);

      const id = crypto.randomUUID();
      const kayit = db
        .prepare(
          `INSERT INTO geri_bildirimler (id, created_at, user_id, konu, mesaj, ek_var, app_version, platform, os_version)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(id, t, me.id, konu, mesaj, ek ? 1 : 0, short(b.app_version), platform, short(b.os_version));
      if (ek) {
        await db.batch([
          kayit,
          db.prepare('INSERT INTO geri_bildirim_ekleri (geri_bildirim_id, data, boyut) VALUES (?, ?, ?)').bind(id, bytesToBase64(ek), ek.length),
        ]);
      } else {
        await kayit.run();
      }
      return c.json({ id, konu, ek: Boolean(ek) }, 201);
    }),
  );

  return r;
}
