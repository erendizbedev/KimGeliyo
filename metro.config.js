// Metro ayarı: expo-router'ın isteğe bağlı olarak (try/catch ile) yüklediği,
// uygulamada kullanılmayan paketleri pakete koymaz.
// expo-symbols tek başına ~976 KB'lık Material Symbols yazı tipini ve büyük bir
// simge tablosunu APK'ya ekliyordu. Bu paketler gerektiğinde listeden çıkarmak yeterli.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const KULLANILMAYAN = new Set(['expo-symbols', '@expo/ui/jetpack-compose', '@expo/ui/jetpack-compose/modifiers', '@expo/ui/swift-ui', '@expo/ui/swift-ui/modifiers']);
const YER_TUTUCU = path.resolve(__dirname, 'scripts/metro/optional-missing.js');
const ROUTER_ISTEGE_BAGLI = `${path.sep}expo-router${path.sep}build${path.sep}optional-libraries${path.sep}`;

// Arayüz ölçeği her ekrandan önce yüklensin: expo-router/entry → src/giris-noktasi.ts → expo-router/entry-classic.
const GIRIS_NOKTASI = path.resolve(__dirname, 'src/giris-noktasi.ts');
const ROUTER_GIRISI = `${path.sep}expo-router${path.sep}entry.js`;

const oncekiCozumleyici = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'expo-router/entry-classic' && context.originModulePath.endsWith(ROUTER_GIRISI)) {
    return { type: 'sourceFile', filePath: GIRIS_NOKTASI };
  }
  if (platform !== 'web' && KULLANILMAYAN.has(moduleName) && context.originModulePath.includes(ROUTER_ISTEGE_BAGLI)) {
    return { type: 'sourceFile', filePath: YER_TUTUCU };
  }
  return (oncekiCozumleyici ?? context.resolveRequest)(context, moduleName, platform);
};

// Modüller uygulama açılırken topluca değil, ilk kullanıldıkları anda çalışır (açılış kısalır).
// Yalnız yan etkisi için alınan modüller (`import 'x'`) yine sırasıyla ve hemen çalışır.
config.transformer.getTransformOptions = async () => ({
  transform: { experimentalImportSupport: true, inlineRequires: true },
});

// expo-sqlite web desteği (yalnızca web; Android'i etkilemez): wasm dosyası ve
// SharedArrayBuffer için gerekli başlıklar. https://docs.expo.dev/versions/latest/sdk/sqlite/#web-setup
config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
