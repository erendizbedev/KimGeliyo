import type { Ctx } from './auth';

/**
 * Telefon bildirimi (push), Firebase Cloud Messaging HTTP v1 ile. Uygulama içi bildirim (notify)
 * her zaman yazılır; push ek olarak, isteğin cevabını bekletmeden (waitUntil) gönderilir.
 * FCM_SERVICE_ACCOUNT gizli değeri yoksa hiçbir şey yapılmaz. Hata isteği asla bozmaz.
 */

/** Kanal göndermeyen eski uygulamanın Android kanalı. Yeni uygulama kendi kanalını anahtarla kaydeder (src/lib/push-native.ts PUSH_CHANNEL). */
export const DEFAULT_PUSH_CHANNEL = 'sosyal-v1';
export const isPushChannel = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v);
/** Bir hesapta en çok bu kadar telefon anahtarı tutulur (eskiler silinir). */
export const MAX_TOKENS_PER_USER = 10;

type ServiceAccount = { project_id: string; client_email: string; private_key: string };
type PushKind = 'follow_request' | 'follow_accepted' | 'event_reaction';

const REACTION_TEXT: Record<string, string> = { heart: 'kalp bıraktı ❤️', like: 'beğendi 👍', eyes: 'göz attı 👀' };

let cachedToken: { value: string; exp: number; email: string } | null = null;

/** İstek bittikten sonra da çalışsın; test ortamında (executionCtx yok) söz kendi başına sürer. */
export function pushLater(c: Ctx, userId: string, kind: PushKind, payload: Record<string, string>) {
  if (!c.env.FCM_SERVICE_ACCOUNT) return;
  const p = sendPush(c.env.DB, c.env.FCM_SERVICE_ACCOUNT, userId, kind, payload).catch((e) => console.error('push', e));
  try {
    c.executionCtx.waitUntil(p);
  } catch {
    // executionCtx yok (test): bekletmeden geç.
  }
}

async function sendPush(db: D1Database, saJson: string, userId: string, kind: PushKind, payload: Record<string, string>) {
  const tokens = (await db.prepare('SELECT token, channel FROM push_tokens WHERE user_id = ?').bind(userId).all<{ token: string; channel: string }>()).results;
  if (tokens.length === 0) return;
  const msg = await messageFor(db, kind, payload);
  if (!msg) return;
  const sa = JSON.parse(saJson) as ServiceAccount;
  const access = await accessToken(sa);
  const url = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/messages:send`;
  await Promise.all(
    tokens.map(async ({ token, channel }) => {
      const res = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: {
            token,
            notification: { title: msg.title, body: msg.body },
            // Dokununca açılacak sayfa (uygulama: notification-opener.tsx).
            data: { ...msg.data, type: kind, body: JSON.stringify(msg.data) },
            android: { priority: 'high', notification: { channel_id: channel } },
          },
        }),
      });
      if (res.ok) return;
      const text = await res.text().catch(() => '');
      // Uygulama silinmiş ya da anahtar geçersiz: bir daha denenmez.
      if (res.status === 404 || text.includes('UNREGISTERED') || (res.status === 400 && text.includes('registration token'))) {
        await db.prepare('DELETE FROM push_tokens WHERE token = ?').bind(token).run();
      } else {
        console.error('fcm', res.status, text.slice(0, 300));
      }
    }),
  );
}

async function messageFor(db: D1Database, kind: PushKind, payload: Record<string, string>) {
  const actorId = kind === 'follow_request' ? payload.from : payload.by;
  const actor = await db
    .prepare('SELECT display_name, username FROM users WHERE id = ?')
    .bind(actorId)
    .first<{ display_name: string | null; username: string }>();
  if (!actor) return null;
  const name = actor.display_name?.trim() || `@${actor.username}`;
  const title = 'Kim Geliyo!';
  if (kind === 'follow_request') return { title, body: `${name} seni takip etmek istiyor`, data: { open: 'bildirimler' } };
  if (kind === 'follow_accepted') return { title, body: `${name} takip isteğini kabul etti`, data: { open: 'bildirimler' } };
  const ev = await db.prepare('SELECT title FROM events WHERE id = ?').bind(payload.event).first<{ title: string }>();
  if (!ev) return null;
  const what = REACTION_TEXT[payload.kind] ?? 'tepki verdi';
  return { title: ev.title, body: `${name} etkinliğine ${what}`, data: { eventId: payload.event } };
}

/** Google OAuth erişim anahtarı (servis hesabı JWT, RS256); ~1 saat önbellekte. */
async function accessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.email === sa.client_email && cachedToken.exp - 60 > now) return cachedToken.value;
  const enc = (o: unknown) => b64url(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = `${enc({ alg: 'RS256', typ: 'JWT' })}.${enc({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (ch) => ch.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned)));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${b64url(sig)}` }),
  });
  if (!res.ok) throw new Error(`oauth ${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in?: number };
  cachedToken = { value: j.access_token, exp: now + (j.expires_in ?? 3600), email: sa.client_email };
  return j.access_token;
}

function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
