# Kim Geliyo!

Organizasyon, buluşma ve görüşme oluşturup "Kim Geliyo!" diye katılımcı toplayan sosyal buluşma uygulaması.

## Teknoloji

| Bileşen | Sürüm |
| --- | --- |
| Expo SDK | 58 (`expo` 58.1.1) |
| React Native | 0.88.1 |
| React | 19.3.0 |
| Expo Router | 58.0.34 |
| TypeScript | 6.0 |
| Node.js | 22.13 veya üstü |
| JDK | 17 |
| Gradle | 9.4.1 (prebuild ile üretilir) |
| Android Gradle Plugin | 9.2.1 |
| Kotlin | 2.2.0 |
| compileSdk / targetSdk / minSdk | 37 / 36 / 24 (Android 7+) |
| Paket adı | `com.kimgeliyo.app` |

`android/` klasörü depoda tutulmaz; `app.json` ayarlarından `expo prebuild` ile üretilir.

## APK nasıl alınır

### GitHub üzerinden (bilgisayar gerekmez)

Her push'ta **Actions → Android APK** iş akışı çalışır. Bitince çalıştırmanın sayfasındaki **Artifacts** bölümünden `kimgeliyo-apk` dosyasını indir. İş akışını elle başlatmak için Actions sekmesinde **Run workflow** düğmesi var.

### Kendi bilgisayarında

Gerekenler: Node.js 22.13+, JDK 17, Android SDK (Android Studio ile gelir, `ANDROID_HOME` tanımlı olmalı).

```bash
npm ci
npm run build:apk
# Çıktı: android/app/build/outputs/apk/release/app-release.apk
```

Geliştirme sırasında:

```bash
npm start          # Expo geliştirme sunucusu
npm run android    # Bağlı cihaz/emülatörde derleyip çalıştırır
```

## Not

APK, depo ayarlarında şu GitHub Secrets tanımlıysa yükleme anahtarıyla imzalanır: `KEYSTORE_BASE64`, `KEY_ALIAS`, `KEYSTORE_PASSWORD`, `KEY_PASSWORD`. Tanımlı değilse deneme (debug) anahtarıyla imzalanır. Anahtar dosyası depoda tutulmaz. Güncellemelerin telefona üstüne kurulabilmesi için her sürüm aynı anahtarla imzalanmalıdır.
