import { Hono, type Context } from 'hono';

import { findReason, isPremiumTestUsername } from './premium';
import { hashPassword, iterationsFrom, needsRehash, newToken, tokenId, verifyPassword } from './password';
import { hashRecoveryCode, newRecoveryCode, verifyRecoveryCode } from './recovery';
import { clearAttempts, hitWindow, recordFailure, remainingLock } from './throttle';
import {
  BIO_MAX,
  CITY_MAX,
  FAVORITE_REASONS_MAX,
  isValidBirthDate,
  isValidUsername,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  NAME_MAX,
  normalizeBio,
  normalizeUsername,
  UUID_RE,
} from './validation';

export type Env = {
  DB: D1Database;
  /** İsteğe bağlı: şifre karması tur sayısı (10.000–100.000). */
  PBKDF2_ITERATIONS?: string;
  /** İsteğe bağlı gizli değer: Firebase servis hesabı JSON'u (telefon bildirimi, src/push.ts). Yoksa push gönderilmez. */
  FCM_SERVICE_ACCOUNT?: string;
};

/** Oturum süresi: 90 gün; kalan süre 30 günün altına inince kullanımda uzatılır. */
export const SESSION_TTL_MS = 90 * 24 * 60 * 60_000;
const SESSION_RENEW_MS = 30 * 24 * 60 * 60_000;
/** Kullanıcı adı başına serbest hatalı giriş; IP başına daha geniş. */
export const USER_FREE_FAILS = 5;
export const IP_FREE_FAILS = 30;
/** Bir IP'den saatte en çok bu kadar yeni hesap. */
export const SIGNUP_PER_HOUR = 10;

/** Profil gizliliği (uygulamadaki canSeeProfileDetails ile aynı anlam). */
export const PRIVACY_LEVELS = ['public', 'followers', 'private'] as const;
export type Privacy = (typeof PRIVACY_LEVELS)[number];

export const isPrivacy = (v: unknown): v is Privacy => typeof v === 'string' && (PRIVACY_LEVELS as readonly string[]).includes(v);

export type UserRow = {
  id: string;
  username: string;
  password_hash: string;
  display_name: string | null;
  /** Profil fotoğrafının son değişme anı (avatars tablosu); fotoğraf yoksa null. */
  avatar_v: number | null;
  bio: string | null;
  birth_date: string | null;
  privacy: Privacy;
  city: string | null;
  /** JSON dizi metni (sebep anahtarları) ya da null. */
  favorite_reasons: string | null;
};

export type Profile = {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  bio: string | null;
  birth_date: string | null;
  privacy: Privacy;
  city: string | null;
  favorite_reasons: string[];
};

export type Ctx = Context<{ Bindings: Env }>;

/** İsteğin geldiği adres (ör. https://api.kimgeliyo.com); fotoğraf adresleri buna göre kurulur. */
export const originOf = (c: { req: { url: string } }) => new URL(c.req.url).origin;

/** Profil fotoğrafı adresi: herkese açık GET /avatars/:id, ?v= önbelleği yeni fotoğrafta tazeler. */
export function avatarUrl(origin: string, id: string, version: number | null): string | null {
  return version === null || version === undefined ? null : `${origin}/avatars/${id}?v=${version}`;
}

/** SQL: kullanıcının fotoğraf sürümü (u takma adlı users satırı için). */
export const AVATAR_V_COL = '(SELECT updated_at FROM avatars WHERE user_id = u.id) AS avatar_v';

/** SQL: UserRow sütunları (u takma adlı users satırı). */
export const USER_COLS = `u.id, u.username, u.password_hash, u.display_name, ${AVATAR_V_COL}, u.bio, u.birth_date, u.privacy, u.city, u.favorite_reasons`;

/** Saklanan favori sebepler (JSON) → yalnızca bugün geçerli anahtarlar. */
export function parseFavoriteReasons(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string' && !!findReason(k)) : [];
  } catch {
    return [];
  }
}

export function toProfile(u: UserRow, origin: string): Profile {
  return {
    id: u.id,
    full_name: u.display_name,
    username: u.username,
    avatar_url: avatarUrl(origin, u.id, u.avatar_v),
    bio: u.bio,
    birth_date: u.birth_date,
    privacy: u.privacy,
    city: u.city ?? null,
    favorite_reasons: parseFavoriteReasons(u.favorite_reasons),
  };
}

export function fail(c: Ctx, status: 400 | 401 | 403 | 404 | 409 | 429, error: string, retryAfterMs?: number) {
  if (retryAfterMs) c.header('Retry-After', String(Math.ceil(retryAfterMs / 1000)));
  return c.json(retryAfterMs ? { error, retryAfterMs } : { error }, status);
}

export async function body(c: Ctx): Promise<Record<string, unknown>> {
  try {
    const b: unknown = await c.req.json();
    return b && typeof b === 'object' && !Array.isArray(b) ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export const str = (v: unknown) => (typeof v === 'string' ? v : '');
const clientIp = (c: Ctx) => c.req.header('CF-Connecting-IP') ?? 'bilinmiyor';

async function startSession(db: D1Database, userId: string, now: number) {
  const token = newToken();
  await db
    .prepare('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await tokenId(token), userId, now, now + SESSION_TTL_MS)
    .run();
  return token;
}

/** Oturum okumak için gereken en az bağlam (diğer rota dosyaları da kullanır). */
type AuthCtx = { env: Env; req: { header(name: string): string | undefined } };

/** Authorization: Bearer <anahtar> → kullanıcı; geçersizse null. */
export async function currentUser(c: AuthCtx, now: number): Promise<{ user: UserRow; sid: string } | null> {
  const m = /^Bearer\s+([A-Za-z0-9_-]{20,100})$/.exec(c.req.header('Authorization') ?? '');
  if (!m) return null;
  const sid = await tokenId(m[1]);
  const row = await c.env.DB
    .prepare(
      `SELECT ${USER_COLS}, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    )
    .bind(sid)
    .first<UserRow & { expires_at: number }>();
  if (!row) return null;
  if (row.expires_at <= now) {
    await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(sid).run();
    return null;
  }
  if (row.expires_at - now < SESSION_RENEW_MS) {
    await c.env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE id = ?').bind(now + SESSION_TTL_MS, sid).run();
  }
  const { expires_at: _, ...user } = row;
  return { user, sid };
}

type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

function checkName(v: unknown): Checked<string> {
  const name = str(v).trim();
  if (!name || name.length > NAME_MAX) return { ok: false, error: 'missing_name' };
  return { ok: true, value: name };
}

function checkBirth(v: unknown, now: number): Checked<string | null> {
  if (v === null || v === undefined || v === '') return { ok: true, value: null };
  if (!isValidBirthDate(v, now)) return { ok: false, error: 'invalid_birth_date' };
  return { ok: true, value: v };
}

function checkCity(v: unknown): Checked<string | null> {
  if (v === null || v === undefined) return { ok: true, value: null };
  if (typeof v !== 'string') return { ok: false, error: 'invalid_city' };
  const city = v.trim().replace(/\s+/g, ' ');
  if (city.length > CITY_MAX) return { ok: false, error: 'city_too_long' };
  return { ok: true, value: city || null };
}

/** En çok 3, geçerli ve tekrarsız sebep anahtarı; boş dizi/null → null (saklanmaz). */
function checkFavoriteReasons(v: unknown): Checked<string | null> {
  if (v === null) return { ok: true, value: null };
  if (!Array.isArray(v) || !v.every((k) => typeof k === 'string' && !!findReason(k))) return { ok: false, error: 'invalid_favorite_reasons' };
  const keys = [...new Set(v as string[])];
  if (keys.length > FAVORITE_REASONS_MAX) return { ok: false, error: 'too_many_favorite_reasons' };
  return { ok: true, value: keys.length ? JSON.stringify(keys) : null };
}

function checkBio(v: unknown): Checked<string | null> {
  const bio = normalizeBio(str(v));
  if (bio.length > BIO_MAX) return { ok: false, error: 'bio_too_long' };
  return { ok: true, value: bio || null };
}

export function authRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();

  r.post('/signup', async (c) => {
    const t = now();
    const b = await body(c);
    const name = checkName(b.fullName);
    if (!name.ok) return fail(c, 400, name.error);
    const username = normalizeUsername(str(b.username));
    if (!isValidUsername(username)) return fail(c, 400, 'invalid_username');
    const password = str(b.password);
    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) return fail(c, 400, 'weak_password');
    const birth = checkBirth(b.birthDate, t);
    if (!birth.ok) return fail(c, 400, birth.error);
    const bio = checkBio(b.bio);
    if (!bio.ok) return fail(c, 400, bio.error);
    const city = checkCity(b.city);
    if (!city.ok) return fail(c, 400, city.error);

    const db = c.env.DB;
    const wait = await hitWindow(db, `signup:ip:${clientIp(c)}`, t, SIGNUP_PER_HOUR, 60 * 60_000);
    if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);
    if (await db.prepare('SELECT 1 FROM users WHERE username = ?').bind(username).first()) {
      return fail(c, 409, 'username_taken');
    }

    // Telefondaki eski hesap sunucuya taşınırken kimliği korunur (yerel veriler bağlı kalsın).
    let id = crypto.randomUUID();
    const legacy = str(b.legacyId).toLowerCase();
    if (UUID_RE.test(legacy) && !(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(legacy).first())) id = legacy;

    const hash = await hashPassword(password, iterationsFrom(c.env.PBKDF2_ITERATIONS));
    const recovery_code = newRecoveryCode();
    try {
      await db
        .prepare(
          `INSERT INTO users (id, username, password_hash, display_name, avatar_url, created_at, bio, birth_date, recovery_hash, recovery_created_at, city)
           VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(id, username, hash, name.value, t, bio.value, birth.value, await hashRecoveryCode(recovery_code), t, city.value)
        .run();
    } catch (e) {
      // Aynı anda iki kayıt: benzersizlik kuralı yakalar.
      if (String(e).includes('UNIQUE')) return fail(c, 409, 'username_taken');
      throw e;
    }
    const token = await startSession(db, id, t);
    const user: UserRow = { id, username, password_hash: hash, display_name: name.value, avatar_v: null, bio: bio.value, birth_date: birth.value, privacy: 'public', city: city.value, favorite_reasons: null };
    return c.json({ token, user: toProfile(user, originOf(c)), recovery_code }, 201);
  });

  r.post('/signin', async (c) => {
    const t = now();
    const b = await body(c);
    const username = normalizeUsername(str(b.username));
    const password = str(b.password);
    const db = c.env.DB;
    const userKey = `login:u:${username}`;
    const ipKey = `login:ip:${clientIp(c)}`;
    const wait = Math.max(await remainingLock(db, userKey, t), await remainingLock(db, ipKey, t));
    if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);

    const user = username
      ? await db
          .prepare(`SELECT ${USER_COLS} FROM users u WHERE u.username = ?`)
          .bind(username)
          .first<UserRow>()
      : null;
    const ok = password.length > 0 && password.length <= MAX_PASSWORD_LENGTH && (await verifyPassword(password.slice(0, MAX_PASSWORD_LENGTH), user?.password_hash ?? null));
    if (!user || !ok) {
      await recordFailure(db, userKey, t, USER_FREE_FAILS);
      await recordFailure(db, ipKey, t, IP_FREE_FAILS);
      return fail(c, 401, 'invalid_credentials');
    }
    await clearAttempts(db, userKey);
    const iterations = iterationsFrom(c.env.PBKDF2_ITERATIONS);
    if (needsRehash(user.password_hash, iterations)) {
      await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(await hashPassword(password, iterations), user.id).run();
    }
    // Süresi dolmuş oturumları temizle.
    await db.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?').bind(user.id, t).run();
    const token = await startSession(db, user.id, t);
    return c.json({ token, user: toProfile(user, originOf(c)) });
  });

  r.get('/me', async (c) => {
    const cur = await currentUser(c, now());
    if (!cur) return fail(c, 401, 'not_signed_in');
    const rec = await c.env.DB.prepare('SELECT recovery_hash IS NOT NULL AS has FROM users WHERE id = ?').bind(cur.user.id).first<{ has: number }>();
    return c.json({ user: toProfile(cur.user, originOf(c)), has_recovery_code: !!rec?.has });
  });

  /** Yeni kurtarma kodu: eskisi geçersiz olur; kod yalnızca bu yanıtta görünür. */
  r.post('/recovery-code', async (c) => {
    const t = now();
    const cur = await currentUser(c, t);
    if (!cur) return fail(c, 401, 'not_signed_in');
    const recovery_code = newRecoveryCode();
    await c.env.DB
      .prepare('UPDATE users SET recovery_hash = ?, recovery_created_at = ? WHERE id = ?')
      .bind(await hashRecoveryCode(recovery_code), t, cur.user.id)
      .run();
    return c.json({ recovery_code });
  });

  /** Şifremi unuttum: kurtarma koduyla yeni şifre. Kod tek kullanımlıktır; tüm oturumlar kapanır. */
  r.post('/reset-password', async (c) => {
    const t = now();
    const b = await body(c);
    const username = normalizeUsername(str(b.username));
    const code = str(b.recovery_code).slice(0, 100);
    const password = str(b.new_password);
    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) return fail(c, 400, 'weak_password');
    const db = c.env.DB;
    const userKey = `reset:u:${username}`;
    const ipKey = `reset:ip:${clientIp(c)}`;
    const wait = Math.max(await remainingLock(db, userKey, t), await remainingLock(db, ipKey, t));
    if (wait > 0) return fail(c, 429, 'too_many_attempts', wait);

    const user = username
      ? await db
          .prepare(
            `SELECT ${USER_COLS}, u.recovery_hash
             FROM users u WHERE u.username = ?`,
          )
          .bind(username)
          .first<UserRow & { recovery_hash: string | null }>()
      : null;
    const ok = await verifyRecoveryCode(code, user?.recovery_hash ?? null);
    if (!user || !ok) {
      await recordFailure(db, userKey, t, USER_FREE_FAILS);
      await recordFailure(db, ipKey, t, IP_FREE_FAILS);
      return fail(c, 400, 'invalid_recovery');
    }
    await clearAttempts(db, userKey);
    const hash = await hashPassword(password, iterationsFrom(c.env.PBKDF2_ITERATIONS));
    const recovery_code = newRecoveryCode();
    const token = newToken();
    // Tek işlemde: yeni şifre ve kod, eski oturumların hepsi kapanır, yeni oturum açılır.
    // Kod eşleşmesi WHERE'de yeniden denetlenir: aynı kod iki kez kullanılamaz. Sonraki adımlar
    // yalnızca güncelleme gerçekten olduysa (yeni karma yazıldıysa) çalışır.
    const applied = 'EXISTS (SELECT 1 FROM users WHERE id = ? AND password_hash = ?)';
    const [upd] = await db.batch([
      db
        .prepare('UPDATE users SET password_hash = ?, recovery_hash = ?, recovery_created_at = ? WHERE id = ? AND recovery_hash = ?')
        .bind(hash, await hashRecoveryCode(recovery_code), t, user.id, user.recovery_hash),
      db.prepare(`DELETE FROM sessions WHERE user_id = ? AND ${applied}`).bind(user.id, user.id, hash),
      db
        .prepare(`INSERT INTO sessions (id, user_id, created_at, expires_at) SELECT ?, ?, ?, ? WHERE ${applied}`)
        .bind(await tokenId(token), user.id, t, t + SESSION_TTL_MS, user.id, hash),
    ]);
    if (!upd.meta.changes) return fail(c, 400, 'invalid_recovery');
    const { recovery_hash: _, ...profile } = user;
    return c.json({ token, user: toProfile({ ...profile, password_hash: hash }, originOf(c)), recovery_code });
  });

  r.patch('/me', async (c) => {
    const t = now();
    const cur = await currentUser(c, t);
    if (!cur) return fail(c, 401, 'not_signed_in');
    const b = await body(c);
    const next = { ...cur.user };
    if (b.full_name !== undefined) {
      const name = checkName(b.full_name);
      if (!name.ok) return fail(c, 400, name.error);
      next.display_name = name.value;
    }
    if (b.username !== undefined) {
      const username = normalizeUsername(str(b.username));
      if (!isValidUsername(username)) return fail(c, 400, 'invalid_username');
      if (username !== cur.user.username) {
        // Premium test adları yalnızca o adla kayıt olana aittir; sonradan bu ada geçilemez.
        if (isPremiumTestUsername(username)) return fail(c, 409, 'username_taken');
        const taken = await c.env.DB.prepare('SELECT 1 FROM users WHERE username = ? AND id <> ?').bind(username, cur.user.id).first();
        if (taken) return fail(c, 409, 'username_taken');
      }
      next.username = username;
    }
    if (b.birth_date !== undefined) {
      const birth = checkBirth(b.birth_date, t);
      if (!birth.ok) return fail(c, 400, birth.error);
      next.birth_date = birth.value;
    }
    if (b.bio !== undefined) {
      const bio = checkBio(b.bio);
      if (!bio.ok) return fail(c, 400, bio.error);
      next.bio = bio.value;
    }
    if (b.privacy !== undefined) {
      if (!isPrivacy(b.privacy)) return fail(c, 400, 'invalid_privacy');
      next.privacy = b.privacy;
    }
    if (b.city !== undefined) {
      const city = checkCity(b.city);
      if (!city.ok) return fail(c, 400, city.error);
      next.city = city.value;
    }
    if (b.favorite_reasons !== undefined) {
      const fav = checkFavoriteReasons(b.favorite_reasons);
      if (!fav.ok) return fail(c, 400, fav.error);
      next.favorite_reasons = fav.value;
    }
    try {
      await c.env.DB
        .prepare('UPDATE users SET username = ?, display_name = ?, bio = ?, birth_date = ?, privacy = ?, city = ?, favorite_reasons = ? WHERE id = ?')
        .bind(next.username, next.display_name, next.bio, next.birth_date, next.privacy, next.city, next.favorite_reasons, next.id)
        .run();
    } catch (e) {
      if (String(e).includes('UNIQUE')) return fail(c, 409, 'username_taken');
      throw e;
    }
    return c.json({ user: toProfile(next, originOf(c)) });
  });

  r.post('/signout', async (c) => {
    const cur = await currentUser(c, now());
    if (cur) await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(cur.sid).run();
    return c.json({ ok: true });
  });

  return r;
}
