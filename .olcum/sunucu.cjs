// Ölçüm için sahte sunucu (uydurma veri). GET /__ayar?ms=400 gecikmeyi değiştirir; GET /__sayac istekleri döker.
const http = require('http');
global.T0 = Date.now();
const { cevap } = require('./veri.cjs');
let ms = 400, liste = [];
const cogalt = (b) => {
  if (b.events) { const e = b.events; b = { events: [...e] }; for (let i = 0; i < 30; i++) { const s = e[i % e.length]; b.events.push({ ...s, id: `x${i}`, starts_at: s.starts_at + (s.starts_at > T0 ? 1 : -1) * (i + 1) * 36e5 * 5 }); } b.events.sort((a, c) => a.starts_at - c.starts_at); }
  if (b.users) { const u = b.users; b = { users: [...u] }; for (let i = 0; i < 40; i++) { const s = u[i % u.length]; b.users.push({ ...s, id: `y${i}`, username: `${s.username}${i}` }); } }
  return b;
};
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  const json = (s, b) => { r.writeHead(s, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(b)); };
  if (u.pathname === '/__ayar') { ms = Number(u.searchParams.get('ms')); return json(200, { ms }); }
  if (u.pathname === '/__sayac') { const l = liste; liste = []; return json(200, l); }
  liste.push(`${q.method} ${q.url}`);
  q.resume();
  setTimeout(() => { const c = cevap(q.method, q.url, {}); json(c.status, cogalt(c.body)); }, ms);
}).listen(8787, () => console.log('hazır'));
