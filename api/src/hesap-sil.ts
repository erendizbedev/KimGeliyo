import { Hono } from 'hono';

import { AVATAR_V_COL, clientIp, IP_FREE_FAILS, USER_FREE_FAILS, type Ctx, type Env, type UserRow } from './auth';
import { blockedBetween, SQL_UUID } from './bildirim';
import { verifyPassword } from './password';
import { pushLater } from './push';
import { esc, formOf, message, page, sameOrigin, waitText } from './sayfa';
import { clearAttempts, recordFailure, remainingLock } from './throttle';
import { MAX_PASSWORD_LENGTH, normalizeUsername } from './validation';

/** Şifre denetimi (giriş ve hesap silme) ile hesabın kalıcı silinmesi; /hesap-sil web sayfası. */

type PasswordCheck = { ok: true; user: UserRow } | { ok: false; wait: number };

/**
 * Kullanıcı adı + şifre. Hatalı deneme sayacı giriş, uygulamadan silme ve web'den silme için ortaktır.
 * Olmayan kullanıcı adında da aynı iş yapılır: yanıt hesabın varlığını ele vermez.
 */
export async function checkPassword(c: Ctx, username: string, password: string, t: number): Promise<PasswordCheck> {
  const db = c.env.DB;
  const userKey = `login:u:${username}`;
  const ipKey = `login:ip:${clientIp(c)}`;
  const wait = Math.max(await remainingLock(db, userKey, t), await remainingLock(db, ipKey, t));
  if (wait > 0) return { ok: false, wait };
  const user = username
    ? await db
        .prepare(`SELECT u.id, u.username, u.password_hash, u.display_name, ${AVATAR_V_COL}, u.bio, u.birth_date, u.city, u.favorite_reasons, u.profile_style, u.privacy FROM users u WHERE u.username = ?`)
        .bind(username)
        .first<UserRow>()
    : null;
  const ok = password.length > 0 && password.length <= MAX_PASSWORD_LENGTH && (await verifyPassword(password, user?.password_hash ?? null));
  if (!user || !ok) {
    await recordFailure(db, userKey, t, USER_FREE_FAILS);
    await recordFailure(db, ipKey, t, IP_FREE_FAILS);
    return { ok: false, wait: 0 };
  }
  await clearAttempts(db, userKey);
  return { ok: true, user };
}

/**
 * Hesabı ve bütün verilerini tek işlemde siler. users satırına bağlı tabloların çoğu ON DELETE CASCADE ile
 * gider; bağı olmayan ya da SET NULL olanlar burada elle silinir. Kullanılmış Premium kodu kullanılmış kalır
 * (used_at durur, used_by null olur).
 */
export async function deleteAccount(c: Ctx, user: Pick<UserRow, 'id' | 'username'>, t: number): Promise<void> {
  const db = c.env.DB;
  const id = user.id;
  // Push alıcıları silmeden önce okunur.
  const cancelled = c.env.FCM_SERVICE_ACCOUNT
    ? (
        await db
          .prepare(
            `SELECT i.user_id, e.id AS event_id, e.title FROM events e JOIN event_invitees i ON i.event_id = e.id
             WHERE e.owner_id = ?1 AND e.closed_at IS NULL AND NOT ${blockedBetween('i.user_id', '?1')}`,
          )
          .bind(id)
          .all<{ user_id: string; event_id: string; title: string }>()
      ).results
    : [];
  await db.batch([
    // Başkalarındaki "bu kişi şunu yaptı" bildirimleri (içerikte kimliği geçer; ender işlem olduğu için dizinsiz taranır).
    db.prepare('DELETE FROM notifications WHERE instr(payload, ?) > 0').bind(id),
    db
      .prepare(
        `INSERT INTO notifications (id, user_id, type, payload, read_at, created_at)
         SELECT ${SQL_UUID}, i.user_id, 'event_cancelled', json_object('title', e.title), NULL, ?2
         FROM events e JOIN event_invitees i ON i.event_id = e.id
         WHERE e.owner_id = ?1 AND e.closed_at IS NULL AND NOT ${blockedBetween('i.user_id', '?1')}`,
      )
      .bind(id, t),
    db.prepare('DELETE FROM geri_bildirimler WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM hata_kayitlari WHERE user_id = ?').bind(id),
    // Sayaç anahtarlarında kimlik ya da kullanıcı adı geçer.
    db.prepare('DELETE FROM login_attempts WHERE instr(key, ?1) > 0 OR key IN (?2, ?3)').bind(id, `login:u:${user.username}`, `reset:u:${user.username}`),
    db.prepare('DELETE FROM users WHERE id = ?').bind(id),
  ]);
  const events = new Map(cancelled.map((x) => [x.event_id, x.title]));
  const only = events.size === 1 ? { event: cancelled[0].event_id, title: cancelled[0].title } : {};
  pushLater(c, [...new Set(cancelled.map((x) => x.user_id))], 'event_cancelled', only as Record<string, string>);
}

const formPage = (c: Ctx, status: 200 | 400 | 403 | 429, username = '', error = '', wait = 0) =>
  page(
    c,
    status,
    {
      title: 'Hesabını sil · KimGeliyo?',
      body: `<div class="card"><h1>Hesabını sil</h1>
<p class="muted gap">Hesabın ve sana ait her şey kalıcı olarak silinir. Geri alınamaz.</p>
<ul><li>Profilin, fotoğrafın, takiplerin ve bildirimlerin</li><li>Kurduğun etkinlikler (sürenlerin davetlilerine iptal bildirimi gider)</li><li>Yanıtların, yorumların, tepkilerin, kapsül fotoğrafların ve puanın</li><li>Premium hakkın</li></ul></div>
<form method="post" action="/hesap-sil">${error ? `<div class="error" role="alert">${esc(error)}</div>` : ''}
<label for="u">Kullanıcı adı</label><input id="u" type="text" name="username" required maxlength="30" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(username)}">
<label for="p">Şifre</label><input id="p" type="password" name="password" required maxlength="${MAX_PASSWORD_LENGTH}" autocomplete="current-password">
<label class="check"><input type="checkbox" name="onay" value="1" required><span>Hesabımın ve verilerimin kalıcı olarak silineceğini anladım.</span></label>
<button class="tehlike">Hesabımı kalıcı olarak sil</button></form>`,
    },
    wait,
  );

export function hesapSilRoutes(now: () => number = Date.now) {
  const r = new Hono<{ Bindings: Env }>();
  r.get('/', (c) => formPage(c, 200));
  r.post('/', async (c) => {
    const t = now();
    if (!sameOrigin(c)) return message(c, 403, 'İstek alınamadı', 'Sayfayı yeniden açıp tekrar dene.');
    const form = await formOf(c);
    if (!form) return message(c, 400, 'İstek alınamadı', 'Sayfayı yeniden açıp tekrar dene.');
    const typed = (form.username ?? '').trim().replace(/^@/, '').slice(0, 30);
    if (form.onay !== '1') return formPage(c, 400, typed, 'Silmek için onay kutusunu işaretle.');
    const checked = await checkPassword(c, normalizeUsername(typed), form.password ?? '', t);
    if (!checked.ok) {
      return checked.wait
        ? formPage(c, 429, typed, `Çok fazla hatalı deneme. ${waitText(checked.wait)}`, checked.wait)
        : formPage(c, 403, typed, 'Kullanıcı adı ya da şifre hatalı.');
    }
    await deleteAccount(c, checked.user, t);
    return message(c, 200, 'Hesabın silindi', 'Hesabın ve sana ait bütün veriler kalıcı olarak silindi. Uygulamayı telefonundan kaldırabilirsin.');
  });
  return r;
}
