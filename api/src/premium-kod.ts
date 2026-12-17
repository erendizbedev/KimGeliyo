/**
 * Tek kullanımlık Premium kodları. Biçim: KG-XXXX-XXXX-XXXX (12 karakter, karıştırılan 0/O/1/I/L yok).
 * Sunucuda yalnızca SHA-256 özeti durur; kod bir kez kullanılır. Kod üretimi: scripts/kod-uret.mjs
 * (aynı alfabe ve özet kuralı).
 */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 12;
/** Kod denemesi: kişi başına saatte en çok 5. */
export const CODE_TRIES_PER_HOUR = 5;
export const DAY_MS = 86_400_000;
/** Kodla açılan Premium'un entitlements.plan değeri. */
export const CODE_PLAN = 'kod';

/** Kullanıcının yazdığını 12 karakterlik çekirdeğe çevirir; geçersizse null. */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 64) return null;
  let s = input.toUpperCase().replace(/[\s-]+/g, '');
  if (s.length === CODE_LENGTH + 2 && s.startsWith('KG')) s = s.slice(2);
  if (s.length !== CODE_LENGTH) return null;
  for (const ch of s) if (!CODE_ALPHABET.includes(ch)) return null;
  return s;
}

export async function hashCode(core: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`KG-${core}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export type RedeemResult = { ok: true; expiresAt: number | null } | { ok: false; error: 'invalid_code' | 'code_used' };

/** Kodu tek adımda kullanıldı yapar ve hesaba Premium yazar (süreli kodlar mevcut süreye eklenir). */
export async function redeemCode(db: D1Database, userId: string, input: unknown, t: number): Promise<RedeemResult> {
  const core = normalizeCode(input);
  if (!core) return { ok: false, error: 'invalid_code' };
  const hash = await hashCode(core);
  // Koşullu güncelleme: aynı kodu aynı anda iki kişi kullanamaz.
  const won = await db
    .prepare('UPDATE premium_kodlari SET used_by = ?1, used_at = ?2 WHERE code_hash = ?3 AND used_at IS NULL RETURNING days')
    .bind(userId, t, hash)
    .first<{ days: number | null }>();
  if (!won) {
    const exists = await db.prepare('SELECT 1 FROM premium_kodlari WHERE code_hash = ?').bind(hash).first();
    return { ok: false, error: exists ? 'code_used' : 'invalid_code' };
  }
  const cur = await db
    .prepare('SELECT expires_at FROM entitlements WHERE user_id = ? AND plan = ?')
    .bind(userId, CODE_PLAN)
    .first<{ expires_at: number | null }>();
  let expiresAt: number | null;
  if (won.days == null || (cur && cur.expires_at == null)) expiresAt = null;
  else expiresAt = Math.max(t, cur?.expires_at ?? 0) + won.days * DAY_MS;
  await db
    .prepare(
      `INSERT INTO entitlements (user_id, plan, expires_at, created_at) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT(user_id, plan) DO UPDATE SET expires_at = ?3`,
    )
    .bind(userId, CODE_PLAN, expiresAt, t)
    .run();
  return { ok: true, expiresAt };
}
