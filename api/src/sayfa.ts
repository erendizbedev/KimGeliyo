import type { Ctx } from './auth';

/** Oturumsuz açık sayfalar (davet, hesap silme) için ortak HTML iskeleti ve güvenlik başlıkları. JS yoktur. */

export const DOWNLOAD_URL = 'https://kimgeliyo.com/#indir';
const MAX_FORM_BYTES = 10_000;

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ENTITIES[ch]);

const CSS = `
:root{color-scheme:dark}
*{box-sizing:border-box;margin:0}
body{min-height:100vh;min-height:100dvh;background:#1A1816;color:#EDE6D6;font:17px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;display:flex;flex-direction:column;align-items:center;padding:18px 16px 24px;-webkit-text-size-adjust:100%}
main{width:100%;max-width:440px;margin:auto 0}
.brand{display:block;text-align:center;font-weight:800;font-size:20px;color:#E8B64C;letter-spacing:-.01em;margin-bottom:14px}
.card{background:#24211E;border:1px solid #38332D;border-radius:20px;padding:24px 20px}
h1{font-size:27px;line-height:1.2;letter-spacing:-.02em;overflow-wrap:anywhere}
p{overflow-wrap:anywhere}
.by,.muted{color:#B5AB99}
.by{margin-bottom:6px}
dl{margin:20px 0 0;padding-top:4px;border-top:1px solid #38332D}
dl div{padding-top:14px}
dt{color:#B5AB99;font-size:14px}
dd{margin:0;font-weight:600;overflow-wrap:anywhere}
.count{margin-top:18px;color:#E8B64C;font-weight:600}
.state{border-radius:14px;padding:14px 16px;margin-bottom:16px;background:#1A1816;border:1px solid #E8B64C}
.state b{display:block;font-size:20px}
.error{border-radius:14px;padding:12px 16px;margin-bottom:16px;background:#3A2320;border:1px solid #C0705F;color:#F6D9D2}
form{margin-top:22px}
.card+form,.card+.state,.card+.error{margin-top:16px}
label{display:block;font-size:15px;font-weight:600;margin-bottom:6px}
input[type=text],input[type=password]{width:100%;height:52px;border-radius:14px;border:1px solid #6B6254;background:#1A1816;color:#EDE6D6;font:inherit;padding:0 16px;margin-bottom:16px}
.check{display:flex;gap:12px;align-items:flex-start;font-weight:400;margin:4px 0 18px}
.check input{width:24px;height:24px;flex:none;accent-color:#E8B64C}
button{width:100%;min-height:56px;border-radius:16px;font:inherit;font-weight:700;font-size:18px;cursor:pointer;border:1px solid #E8B64C;background:#E8B64C;color:#1A1816}
button+button{margin-top:10px}
button.ikincil{background:transparent;color:#EDE6D6;border-color:#6B6254}
button.tehlike{background:#D9705C;border-color:#D9705C;color:#1A1816}
:focus-visible{outline:3px solid #EDE6D6;outline-offset:2px}
ul{padding-left:20px;margin:14px 0 0}
li+li{margin-top:4px}
.gap{margin-top:12px}
footer{margin-top:18px;text-align:center;font-size:15px;color:#B5AB99}
footer a{color:#E8B64C;font-weight:600;display:inline-block;padding:8px}
`;

let cssHash: string | undefined;

export async function page(c: Ctx, status: 200 | 400 | 403 | 404 | 409 | 410 | 413 | 429, o: { title: string; body: string; head?: string }, retryAfterMs = 0) {
  if (!cssHash) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(CSS)));
    cssHash = btoa(String.fromCharCode(...h));
  }
  if (retryAfterMs > 0) c.header('Retry-After', String(Math.ceil(retryAfterMs / 1000)));
  c.header('Content-Security-Policy', `default-src 'none'; style-src 'sha256-${cssHash}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`);
  c.header('Referrer-Policy', 'no-referrer');
  c.header('X-Robots-Tag', 'noindex, nofollow');
  c.header('X-Frame-Options', 'DENY');
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Cache-Control', 'private, no-store');
  return c.html(
    `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#1A1816">
<title>${esc(o.title)}</title>${o.head ?? ''}<style>${CSS}</style></head>
<body><main><span class="brand">KimGeliyo?</span>${o.body}</main></body></html>`,
    status,
  );
}

export const message = (c: Ctx, status: Parameters<typeof page>[1], title: string, text: string, retryAfterMs = 0) =>
  page(c, status, { title: `${title} · KimGeliyo?`, body: `<div class="card"><h1>${esc(title)}</h1><p class="muted gap">${esc(text)}</p></div>` }, retryAfterMs);

/** "3 dakika sonra" gibi bekleme metni. */
export const waitText = (ms: number) => (ms < 60_000 ? 'Bir dakika sonra yeniden dene.' : `${Math.ceil(ms / 60_000)} dakika sonra yeniden dene.`);

/**
 * Form yalnızca kendi sayfamızdan gelebilir. Referrer-Policy: no-referrer yüzünden tarayıcı kendi
 * formumuzda da "Origin: null" gönderir; o durumda Sec-Fetch-Site'a bakılır. İkisi de yoksa istek
 * çok eski bir tarayıcıdandır (çerez SameSite=Lax olduğundan başka siteden yanıt değiştirilemez).
 */
export function sameOrigin(c: Ctx): boolean {
  const site = c.req.header('Sec-Fetch-Site');
  if (site && site !== 'same-origin') return false;
  const origin = c.req.header('Origin');
  return !origin || origin === 'null' || origin === new URL(c.req.url).origin;
}

/** Form alanları (metin); gövde çok büyük ya da bozuksa null. */
export async function formOf(c: Ctx): Promise<Record<string, string> | null> {
  if (Number(c.req.header('Content-Length') ?? 0) > MAX_FORM_BYTES) return null;
  if (!(c.req.header('Content-Type') ?? '').toLowerCase().startsWith('application/x-www-form-urlencoded')) return null;
  const text = await c.req.text();
  return text.length > MAX_FORM_BYTES ? null : Object.fromEntries(new URLSearchParams(text));
}
