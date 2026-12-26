import { Hono } from 'hono';

import { DEFAULT_PUSH_CHANNEL, isPushChannel, MAX_TOKENS_PER_USER } from './push';
import { AVATAR_V_COL, body, fail, originOf, toProfile, type Env, type UserRow } from './auth';
import { authed, canSee, paramId, validId, viewerOf } from './people';
import { FREE_MONTHLY_EVENT_LIMIT, nextPeriodStart, periodOf, premiumStatus, usedThisPeriod } from './premium';
import { scoreHistory, statsFor } from './stats';
import { CODE_TRIES_PER_HOUR, redeemCode } from './premium-kod';
import { hitWindow } from './throttle';

/**
 * Hesaba bağlı sunucu verileri: profil fotoğrafı, ayarlar, Premium hakkı ve sosyal puan.
 * Telefonda yalnızca oturum anahtarı kalır.
 */

/** Profil fotoğrafı: en çok 150 KB JPEG (uygulama 256 px'e küçültür). */
export const AVATAR_MAX_BYTES = 150 * 1024;
export const AVATAR_UPLOADS_PER_HOUR = 30;
export const AVATAR_CACHE_SECONDS = 86_400;

/**
 * Ayarlar: API adı → saklama anahtarı, varsayılan. app_sounds uygulamadaki ses-tercih.ts
 * ("ayar:uygulama-sesleri", varsayılan açık) ile aynıdır; "1"/"0" olarak saklanır.
 */
const SETTINGS = {
  app_sounds: { key: 'ayar:uygulama-sesleri', default: true },
} as const;
type SettingName = keyof typeof SETTINGS;

/** base64 (isteğe bağlı "data:image/jpeg;base64," önekiyle) → baytlar; geçersizse null. */
export function decodeBase64(input: string): Uint8Array | null {
  const raw = input.replace(/^data:image\/jpe?g;base64,/i, '').replace(/\s+/g, '');
  if (!raw || raw.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) return null;
  try {
    const bin = atob(raw);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

export const isJpeg = (b: Uint8Array) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

export function bytesToBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

async function readSettings(db: D1Database, userId: string) {
  const rows = (await db.prepare('SELECT key, value FROM user_settings WHERE user_id = ?').bind(userId).all<{ key: string; value: string }>()).results;
  const stored = new Map(rows.map((r) => [r.key, r.value]));
  const out = {} as Record<SettingName, boolean>;
  for (const [name, def] of Object.entries(SETTINGS) as [SettingName, (typeof SETTINGS)[SettingName]][]) {
    const v = stored.get(def.key);
    out[name] = v === '1' ? true : v === '0' ? false : def.default;
  }
  return out;
}

async function freshUser(db: D1Database, id: string): Promise<UserRow> {
  return (await db
    .prepare(`SELECT u.id, u.username, u.password_hash, u.display_name, ${AVATAR_V_COL}, u.bio, u.birth_date, u.city, u.favorite_reasons, u.profile_style, u.privacy FROM users u WHERE u.id = ?`)
    .bind(id)
    .first<UserRow>())!;
}

/** /me altındaki hesap verileri. */
export function accountRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();
  const auth = authed(now);

  r.put(
    '/avatar',
    auth(async (c, me, t) => {
      const b = await body(c);
      if (typeof b.data !== 'string') return fail(c, 400, 'invalid_image');
      // Kod çözmeden önce kaba boyut denetimi (base64 4/3 büyür).
      if (b.data.length > Math.ceil((AVATAR_MAX_BYTES * 4) / 3) + 64) return fail(c, 400, 'invalid_image');
      const bytes = decodeBase64(b.data);
      if (!bytes || !isJpeg(bytes)) return fail(c, 400, 'invalid_image');
      if (bytes.length > AVATAR_MAX_BYTES) return fail(c, 400, 'invalid_image');
      const db = c.env.DB;
      const wait = await hitWindow(db, `avatar:u:${me.id}`, t, AVATAR_UPLOADS_PER_HOUR, 60 * 60_000);
      if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);
      // Aynı milisaniyede iki yükleme olsa da adres değişsin diye sürüm hep artar.
      const prev = await db.prepare('SELECT updated_at FROM avatars WHERE user_id = ?').bind(me.id).first<{ updated_at: number }>();
      const version = Math.max(t, (prev?.updated_at ?? 0) + 1);
      await db
        .prepare(
          `INSERT INTO avatars (user_id, data, updated_at) VALUES (?1, ?2, ?3)
           ON CONFLICT(user_id) DO UPDATE SET data = ?2, updated_at = ?3`,
        )
        .bind(me.id, bytesToBase64(bytes), version)
        .run();
      return c.json({ user: toProfile(await freshUser(db, me.id), originOf(c)) });
    }),
  );

  r.delete(
    '/avatar',
    auth(async (c, me) => {
      await c.env.DB.prepare('DELETE FROM avatars WHERE user_id = ?').bind(me.id).run();
      return c.json({ user: toProfile(await freshUser(c.env.DB, me.id), originOf(c)) });
    }),
  );

  // Telefon bildirimi (push) anahtarı: girişten sonra kaydedilir, çıkışta silinir (API.md 6.5).
  r.put(
    '/push-token',
    auth(async (c, me, t) => {
      const b = await body(c);
      const token = typeof b.token === 'string' ? b.token.trim() : '';
      const platform = b.platform === undefined ? 'android' : b.platform;
      if (!token || token.length > 4096 || (platform !== 'android' && platform !== 'ios')) return fail(c, 400, 'invalid_push_token');
      // Kanal isteğe bağlı: eski uygulama göndermez, tanınmayan değer eski kanala düşer.
      const channel = isPushChannel(b.channel) ? b.channel : DEFAULT_PUSH_CHANNEL;
      const db = c.env.DB;
      await db.batch([
        // Aynı telefona başka hesap girdiyse anahtar yeni hesaba geçer.
        db
          .prepare(
            `INSERT INTO push_tokens (token, user_id, platform, created_at, updated_at, channel) VALUES (?1, ?2, ?3, ?4, ?4, ?5)
             ON CONFLICT(token) DO UPDATE SET user_id = ?2, platform = ?3, updated_at = ?4, channel = ?5`,
          )
          .bind(token, me.id, platform, t, channel),
        db
          .prepare(
            `DELETE FROM push_tokens WHERE user_id = ?1 AND token NOT IN
             (SELECT token FROM push_tokens WHERE user_id = ?1 ORDER BY updated_at DESC LIMIT ?2)`,
          )
          .bind(me.id, MAX_TOKENS_PER_USER),
      ]);
      return c.json({ ok: true });
    }),
  );

  r.delete(
    '/push-token',
    auth(async (c, me) => {
      const b = await body(c);
      if (typeof b.token !== 'string' || !b.token) return fail(c, 400, 'invalid_push_token');
      await c.env.DB.prepare('DELETE FROM push_tokens WHERE token = ? AND user_id = ?').bind(b.token.trim(), me.id).run();
      return c.json({ ok: true });
    }),
  );

  r.get(
    '/settings',
    auth(async (c, me) => c.json({ settings: await readSettings(c.env.DB, me.id) })),
  );

  // Yalnızca gönderilen ayarlar değişir; bilinmeyen ad ya da yanlış tür → 400 invalid_settings.
  r.patch(
    '/settings',
    auth(async (c, me, t) => {
      const b = await body(c);
      const entries = Object.entries(b);
      for (const [name, value] of entries) {
        if (!(name in SETTINGS) || typeof value !== 'boolean') return fail(c, 400, 'invalid_settings');
      }
      const db = c.env.DB;
      for (const [name, value] of entries) {
        await db
          .prepare(
            `INSERT INTO user_settings (user_id, key, value, updated_at) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(user_id, key) DO UPDATE SET value = ?3, updated_at = ?4`,
          )
          .bind(me.id, SETTINGS[name as SettingName].key, value ? '1' : '0', t)
          .run();
      }
      return c.json({ settings: await readSettings(db, me.id) });
    }),
  );

  r.get(
    '/entitlement',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const status = await premiumStatus(db, me, t);
      const period = periodOf(t);
      return c.json({
        premium: status.premium,
        source: status.source,
        monthly_limit: status.premium ? null : FREE_MONTHLY_EVENT_LIMIT,
        used_this_month: await usedThisPeriod(db, me.id, period),
        period,
        resets_at: nextPeriodStart(t),
      });
    }),
  );

  r.post(
    '/premium-code',
    auth(async (c, me, t) => {
      const db = c.env.DB;
      const wait = await hitWindow(db, `premium-kod:${me.id}`, t, CODE_TRIES_PER_HOUR, 60 * 60_000);
      if (wait) return fail(c, 429, 'too_many_attempts', wait);
      const b = await body(c);
      const res = await redeemCode(db, me.id, b.code, t);
      if (!res.ok) return fail(c, res.error === 'code_used' ? 409 : 400, res.error);
      return c.json({ premium: true, source: 'code', expires_at: res.expiresAt });
    }),
  );

  r.get(
    '/stats',
    auth(async (c, me) => c.json(await statsFor(c.env.DB, me.id))),
  );

  // Gelişmiş puan geçmişi (Premium): puanın hangi etkinlikten geldiği, aylar ve kişiler.
  r.get(
    '/score-history',
    auth(async (c, me, t) => {
      if (!(await premiumStatus(c.env.DB, me, t)).premium) return fail(c, 403, 'premium_required');
      return c.json(await scoreHistory(c.env.DB, viewerOf(c, me)));
    }),
  );

  return r;
}

/** /users/:id/stats: başkasının puanı, profil ayrıntılarını görebiliyorsa. */
export function userStatsRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();
  const auth = authed(now);
  r.get(
    '/:id/stats',
    auth(async (c, me) => {
      const id = paramId(c);
      if (!validId(id)) return fail(c, 404, 'user_not_found');
      const row = await c.env.DB
        .prepare(
          `SELECT u.id, u.privacy, EXISTS (SELECT 1 FROM follows WHERE follower_id = ?1 AND followee_id = u.id) AS i_follow,
             EXISTS (SELECT 1 FROM blocks WHERE blocker_id = ?1 AND blocked_id = u.id) AS i_blocked,
             EXISTS (SELECT 1 FROM blocks WHERE blocker_id = u.id AND blocked_id = ?1) AS blocked_me
           FROM users u WHERE u.id = ?2`,
        )
        .bind(me.id, id)
        .first<{ id: string; privacy: 'public' | 'followers' | 'private'; i_follow: number; i_blocked: number; blocked_me: number }>();
      if (!row || (row.blocked_me && !row.i_blocked)) return fail(c, 404, 'user_not_found');
      if (row.i_blocked || !canSee(me.id, row)) return fail(c, 403, 'profile_hidden');
      return c.json(await statsFor(c.env.DB, id));
    }),
  );
  return r;
}

/** Herkese açık profil fotoğrafı (oturum gerekmez; ad ve fotoğraf gizlilikten bağımsız açıktır). */
export function avatarRoutes() {
  const r = new Hono<{ Bindings: Env }>();
  r.get('/:id', async (c) => {
    const id = (c.req.param('id') ?? '').toLowerCase();
    const row = validId(id)
      ? await c.env.DB.prepare('SELECT data FROM avatars WHERE user_id = ?').bind(id).first<{ data: string }>()
      : null;
    if (!row) return c.json({ error: 'avatar_not_found' }, 404);
    const bytes = decodeBase64(row.data)!;
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': 'image/jpeg',
        'Content-Length': String(bytes.length),
        'Cache-Control': `public, max-age=${AVATAR_CACHE_SECONDS}`,
      },
    });
  });
  return r;
}
