const fs = require('fs');
const path = require('path');

/**
 * app.json'u okur; Firebase dosyası (google-services.json, proje kökü) varsa Android'e ekler.
 * Dosya yoksa derleme yine olur, yalnızca telefon bildirimi (push) çalışmaz.
 * Dosyayı Firebase konsolundan (paket adı com.kimgeliyo.app) indirip proje köküne koyun.
 */
module.exports = ({ config }) => {
  if (fs.existsSync(path.join(__dirname, 'google-services.json'))) {
    config.android = { ...config.android, googleServicesFile: './google-services.json' };
  }
  return config;
};
