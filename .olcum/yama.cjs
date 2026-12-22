// Yalnız ölçüm derlemesi: sunucuyu sahteye çevirir ve zaman damgası günlükleri ekler. Uygulama koduna girmez.
const fs = require('fs');
const kok = process.argv[2];
const y = (f, fn) => { const p = `${kok}/${f}`; const o = fs.readFileSync(p, 'utf8'); const n = fn(o); if (n === o) throw new Error('yama tutmadı: ' + f); fs.writeFileSync(p, n); };
y('src/lib/api-config.ts', (s) => s.replace("'https://api.kimgeliyo.com'", "'http://10.0.2.2:8787'"));
y('app.json', (s) => { const j = JSON.parse(s); j.expo.plugins.find((p) => p[0] === 'expo-build-properties')[1].android.usesCleartextTraffic = true; return JSON.stringify(j); });
y('src/app/(app)/(tabs)/index.tsx', (s) => s.replace(/(\n  const \{ events, eventsStatus[^\n]*useKimGeliyo\(\);)/, "$1\n  useEffect(() => { console.log('OLCUM ana-' + eventsStatus); }, [eventsStatus]);").replace("import { useCallback, useState } from 'react'", "import { useCallback, useEffect, useState } from 'react'"));
y('src/components/giris/karsilama-ekrani.tsx', (s) => s.replace("export function KarsilamaEkrani", "function useOlc() { useEffect(() => { console.log('OLCUM karsilama'); }, []); }\nexport function KarsilamaEkrani").replace("  const { top, bottom } = useSafeAreaInsets();", "  useOlc();\n  const { top, bottom } = useSafeAreaInsets();").replace(/^/, "import { useEffect } from 'react';\n"));
fs.writeFileSync(`${kok}/src/lib/olcum-audio.ts`, `import { createAudioPlayer as asil, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
export { setAudioModeAsync, type AudioPlayer };
let no = 0;
export function createAudioPlayer(...a: Parameters<typeof asil>): AudioPlayer {
  const t = performance.now(); const p = asil(...a); const n = ++no;
  console.log('OLCUM ses-kur ' + n + ' ' + (performance.now() - t).toFixed(1));
  p.addListener('playbackStatusUpdate', (s) => console.log('OLCUM ses-durum ' + n + ' ' + s.playing + ' ' + s.playbackState + ' ' + s.currentTime));
  return p;
}
`);
y('src/lib/ses.ts', (s) => s.replace("from 'expo-audio'", "from '@/lib/olcum-audio'").replace(/export function sesCal\(ad: SesAdi\): void \{/, "$&\n  console.log('OLCUM ses-iste ' + ad);"));
y('src/giris-noktasi.ts', (s) => s.replace("import '@/lib/arayuz-olcegi';", "import '@/lib/olcum-basi';\nimport '@/lib/arayuz-olcegi';"));
fs.writeFileSync(`${kok}/src/lib/olcum-basi.ts`, "console.log('OLCUM js-basi');\nexport {};\n");
y('src/app/_layout.tsx', (s) => s.replace("SplashScreen.hideAsync().catch(() => {});", "{ console.log('OLCUM kok-hazir'); SplashScreen.hideAsync().catch(() => {}); }").replace("export default function RootLayout() {", "export default function RootLayout() {\n  console.log('OLCUM kok-cizim');"));
if (process.argv[3] === 'satir') y('metro.config.js', (s) => s.replace('// expo-sqlite web desteği', "config.transformer.getTransformOptions = async () => ({ transform: { experimentalImportSupport: true, inlineRequires: true } });\n// expo-sqlite web desteği"));
