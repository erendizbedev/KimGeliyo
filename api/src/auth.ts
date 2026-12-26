import { Hono, type Context } from 'hono';

import { findReason, isPremiumTestUsername, premiumStatus } from './premium';
import { hashPassword, iterationsFrom, needsRehash, newToken, tokenId, verifyPassword } from './password';
import { hashRecoveryCode, newRecoveryCode, verifyRecoveryCode } from './recovery';
import { checkPassword, deleteAccount } from './hesap-sil';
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
  normalizeCity,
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
  /** Şehir (profilde konum rozeti); yoksa null. */
  city: string | null;
  /** Sevdiği etkinlikler: sebep anahtarlarının JSON dizisi; yoksa null. */
  favorite_reasons: string | null;
  /** Profil süsleri: JSON (ProfileStyle); yoksa null. */
  profile_style: string | null;
  privacy: Privacy;
};

export type Profile = {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  bio: string | null;
  birth_date: string | null;
  city: string | null;
  favorite_reasons: string[];
  profile_style: ProfileStyle;
  privacy: Privacy;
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

export function toProfile(u: UserRow, origin: string): Profile {
  return {
    id: u.id,
    full_name: u.display_name,
    username: u.username,
    avatar_url: avatarUrl(origin, u.id, u.avatar_v),
    bio: u.bio,
    birth_date: u.birth_date,
    city: u.city ?? null,
    favorite_reasons: parseFavoriteReasons(u.favorite_reasons),
    profile_style: parseProfileStyle(u.profile_style),
    privacy: u.privacy,
  };
}

/** Profil süsleri (Premium): alan → izinli değerler. */
const PROFILE_STYLES = {
  theme: ['gun-batimi', 'okyanus', 'orman', 'gece-moru', 'altin', 'kiraz'],
  zodiac_style: ['altin', 'neon', 'yildiz'],
  emblem: ['tac', 'alev', 'elmas', 'yildiz'],
} as const;
type StyleKey = keyof typeof PROFILE_STYLES;
export type ProfileStyle = Record<StyleKey, string | null>;
const STYLE_KEYS = Object.keys(PROFILE_STYLES) as StyleKey[];
const isStyle = (key: StyleKey, v: unknown): v is string => typeof v === 'string' && (PROFILE_STYLES[key] as readonly string[]).includes(v);

export function parseProfileStyle(stored: string | null | undefined): ProfileStyle {
  let v: Partial<Record<StyleKey, unknown>> = {};
  try {
    v = JSON.parse(stored ?? '{}') ?? {};
  } catch {
    // Bozuk kayıt: süs yok sayılır.
  }
  const out: ProfileStyle = { theme: null, zodiac_style: null, emblem: null };
  for (const key of STYLE_KEYS) if (isStyle(key, v[key])) out[key] = v[key] as string;
  return out;
}

/** Gönderilen alanlar değişir, null siler, gönderilmeyen kalır; profile_style null hepsini siler. Saklanan biçim JSON. */
function checkStyle(v: unknown, stored: string | null): Checked<string | null> {
  if (v === null) return { ok: true, value: null };
  if (typeof v !== 'object' || Array.isArray(v)) return { ok: false, error: 'invalid_profile_style' };
  const next = parseProfileStyle(stored);
  for (const key of STYLE_KEYS) {
    const x = (v as Record<string, unknown>)[key];
    if (x === undefined) continue;
    if (x !== null && !isStyle(key, x)) return { ok: false, error: 'invalid_profile_style' };
    next[key] = x;
  }
  return { ok: true, value: STYLE_KEYS.some((key) => next[key]) ? JSON.stringify(next) : null };
}

/** Saklanan JSON → geçerli sebep anahtarları (bozuk ya da bilinmeyen değerler atlanır). */
export function parseFavoriteReasons(stored: string | null | undefined): string[] {
  if (!stored) return [];
  try {
    const v: unknown = JSON.parse(stored);
    if (!Array.isArray(v)) return [];
    return [...new Set(v.filter((k): k is string => !!findReason(k)))].slice(0, FAVORITE_REASONS_MAX);
  } catch {
    return [];
  }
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
export const clientIp = (c: Ctx) => c.req.header('CF-Connecting-IP') ?? 'bilinmiyor';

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
      `SELECT u.id, u.username, u.password_hash, u.display_name, ${AVATAR_V_COL}, u.bio, u.birth_date, u.city, u.favorite_reasons, u.profile_style, u.privacy, s.expires_at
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

function checkBio(v: unknown): Checked<string | null> {
  const bio = normalizeBio(str(v));
  if (bio.length > BIO_MAX) return { ok: false, error: 'bio_too_long' };
  return { ok: true, value: bio || null };
}

function checkCity(v: unknown): Checked<string | null> {
  if (v === null || v === undefined) return { ok: true, value: null };
  if (typeof v !== 'string') return { ok: false, error: 'invalid_city' };
  const city = normalizeCity(v);
  if (city.length > CITY_MAX) return { ok: false, error: 'invalid_city' };
  return { ok: true, value: city || null };
}

/** En çok 3, tekrarsız, geçerli sebep anahtarı; boş dizi ya da null temizler. Saklanan biçim JSON. */
function checkFavorites(v: unknown): Checked<string | null> {
  if (v === null || v === undefined) return { ok: true, value: null };
  if (!Array.isArray(v) || v.length > FAVORITE_REASONS_MAX) return { ok: false, error: 'invalid_favorite_reasons' };
  if (!v.every((k) => findReason(k)) || new Set(v).size !== v.length) return { ok: false, error: 'invalid_favorite_reasons' };
  return { ok: true, value: v.length ? JSON.stringify(v) : null };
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
    const user: UserRow = { id, username, password_hash: hash, display_name: name.value, avatar_v: null, bio: bio.value, birth_date: birth.value, city: city.value, favorite_reasons: null, profile_style: null, privacy: 'public' };
    return c.json({ token, user: toProfile(user, originOf(c)), recovery_code }, 201);
  });

  r.post('/signin', async (c) => {
    const t = now();
    const b = await body(c);
    const username = normalizeUsername(str(b.username));
    const password = str(b.password);
    const db = c.env.DB;
    const checked = await checkPassword(c, username, password, t);
    if (!checked.ok) return checked.wait ? fail(c, 429, 'too_many_attempts', checked.wait) : fail(c, 401, 'invalid_credentials');
    const { user } = checked;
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
            `SELECT u.id, u.username, u.password_hash, u.display_name, ${AVATAR_V_COL}, u.bio, u.birth_date, u.city, u.favorite_reasons, u.profile_style, u.privacy, u.recovery_hash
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
    if (b.city !== undefined) {
      const city = checkCity(b.city);
      if (!city.ok) return fail(c, 400, city.error);
      next.city = city.value;
    }
    if (b.favorite_reasons !== undefined) {
      const fav = checkFavorites(b.favorite_reasons);
      if (!fav.ok) return fail(c, 400, fav.error);
      next.favorite_reasons = fav.value;
    }
    if (b.profile_style !== undefined) {
      const style = checkStyle(b.profile_style, cur.user.profile_style);
      if (!style.ok) return fail(c, 400, style.error);
      next.profile_style = style.value;
    }
    if (b.privacy !== undefined) {
      if (!isPrivacy(b.privacy)) return fail(c, 400, 'invalid_privacy');
      next.privacy = b.privacy;
    }
    // Süs takmak Premium ister; kaldırmak ve aynı değeri yeniden göndermek istemez.
    if (next.profile_style !== null && next.profile_style !== cur.user.profile_style && !(await premiumStatus(c.env.DB, cur.user, t)).premium) {
      return fail(c, 403, 'premium_required');
    }
    try {
      await c.env.DB
        .prepare('UPDATE users SET username = ?, display_name = ?, bio = ?, birth_date = ?, city = ?, favorite_reasons = ?, profile_style = ?, privacy = ? WHERE id = ?')
        .bind(next.username, next.display_name, next.bio, next.birth_date, next.city, next.favorite_reasons, next.profile_style, next.privacy, next.id)
        .run();
    } catch (e) {
      if (String(e).includes('UNIQUE')) return fail(c, 409, 'username_taken');
      throw e;
    }
    return c.json({ user: toProfile(next, originOf(c)) });
  });

  /** Hesabı kalıcı olarak siler; şifre yeniden sorulur (hatalı deneme kısıtı girişle ortaktır). */
  r.delete('/me', async (c) => {
    const t = now();
    const cur = await currentUser(c, t);
    if (!cur) return fail(c, 401, 'not_signed_in');
    const checked = await checkPassword(c, cur.user.username, str((await body(c)).password), t);
    if (!checked.ok) return checked.wait ? fail(c, 429, 'too_many_attempts', checked.wait) : fail(c, 403, 'wrong_password');
    await deleteAccount(c, checked.user, t);
    return c.json({ ok: true });
  });

  r.post('/signout', async (c) => {
    const cur = await currentUser(c, now());
    if (cur) await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(cur.sid).run();
    return c.json({ ok: true });
  });

  return r;
}
