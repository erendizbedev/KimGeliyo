const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

/**
 * Bildirim sesleri (expo-notifications `sounds`) yalnızca JS'te adıyla geçer. Kaynak küçültme (enableShrinkResources)
 * onları kullanılmıyor sanıp APK'dan siler, telefon da varsayılan sesi çalar. res/raw/bildirim_keep.xml hepsini korur.
 */
function bildirimSesleri(config) {
  const eklenti = (config.plugins ?? []).find((p) => Array.isArray(p) && p[0] === 'expo-notifications');
  return (eklenti?.[1]?.sounds ?? []).map((yol) => path.basename(yol, path.extname(yol)));
}
function korumaXml(sesler) {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="${sesler.map((ad) => `@raw/${ad}`).join(',')}" />
`;
}
function sesleriKoru(config) {
  const sesler = bildirimSesleri(config);
  if (sesler.length === 0) return config;
  return withDangerousMod(config, [
    'android',
    (c) => {
      const raw = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res/raw');
      fs.mkdirSync(raw, { recursive: true });
      fs.writeFileSync(path.join(raw, 'bildirim_keep.xml'), korumaXml(sesler));
      return c;
    },
  ]);
}

/**
 * app.json'u okur; Firebase dosyası (google-services.json, proje kökü) varsa Android'e ekler.
 * Dosya yoksa derleme yine olur, yalnızca telefon bildirimi (push) çalışmaz.
 * Dosyayı Firebase konsolundan (paket adı com.kimgeliyo.app) indirip proje köküne koyun.
 */
module.exports = ({ config }) => {
  if (fs.existsSync(path.join(__dirname, 'google-services.json'))) {
    config.android = { ...config.android, googleServicesFile: './google-services.json' };
  }
  return sesleriKoru(config);
};
module.exports.bildirimSesleri = bildirimSesleri;
module.exports.korumaXml = korumaXml;
