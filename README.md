<p align="center">
  <img src="assets/logo/logo-horizontal.svg" alt="Kim Geliyo!" width="420">
</p>

<h3 align="center">Herkesi tek tek arama. Davet et, kim geliyor gör.</h3>

<p align="center">
  <a href="https://github.com/erendizbedev/kimgeliyo/raw/main/web/indir/KimGeliyo.apk"><b>📱 Android APK indir (v0.10)</b></a>
  &nbsp;·&nbsp;
  <a href="https://kimgeliyo.com"><b>🌐 kimgeliyo.com</b></a>
</p>

# Kim Geliyo!

Sosyal buluşma ve organizasyon uygulaması. Buluşmayı kur, arkadaşlarını çağır; kim geliyor, kim gelemiyor, hepsini tek ekranda gör.

## Ekranlar

<p align="center">
  <img src="docs/ekranlar/1-ana-ekran.webp" alt="Ana ekran: yaklaşan buluşma ve geri sayım" width="240">
  <img src="docs/ekranlar/2-etkinlik.webp" alt="Etkinlik: katılıyor, katılmıyor, bekleniyor" width="240">
  <img src="docs/ekranlar/3-sebep-sec.webp" alt="Buluşma sebebi seçimi" width="240">
</p>
<p align="center">
  <img src="docs/ekranlar/4-arkadaslar.webp" alt="Arkadaşlar ve sosyal puanları" width="240">
  <img src="docs/ekranlar/5-sosyal-puan.webp" alt="Sosyal puan ve rozetler" width="240">
  <img src="docs/ekranlar/7-premium.webp" alt="Kim Geliyo Premium" width="240">
</p>

| Ekran | Ne yapar |
| --- | --- |
| Ana ekran | Yaklaşan buluşma, geri sayım, gelenler ve davetlerin. Ortadaki zil düğmesiyle yeni buluşma kurulur. |
| Etkinlik | Katılıyor / katılmıyor / bekleniyor sayıları, kişi listesi, WhatsApp ile paylaşım. |
| Sebep seç | Halı sahadan aile ziyaretine hazır buluşma sebepleri; bazıları Premium. |
| Arkadaşlar | Arkadaş listesi ve sosyal puanları. |
| Sosyal puan | Sözünü tutan puan ve rozet kazanır. |
| Premium | Sınırsız etkinlik, özel sebepler ve davet kartları. |

## Özellikler

- Buluşma oluştur: sebep, kişiler, tarih ve saat, konum, notlar
- Davet et, "Geliyorum" / "Gelmiyorum" (mazeretli) yanıtlarını topla
- Geri sayım ve hatırlatma
- Sosyal puan ve rozetler
- Profil, takip, gizli profil, doğum tarihi ve burç rozeti
- Ücretsiz kullanımda ayda 2 etkinlik; Premium'da sınır yok

> Durum: geliştirme aşaması, sürüm 0.14.0. Hesaplar, etkinlikler, bildirimler ve ayarlar sunucuda (api.kimgeliyo.com) tutulur; telefonda yalnızca oturum jetonu durur. Google Play'de henüz yayında değil.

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

Her push'ta **Actions → Android APK** iş akışı çalışır ve APK'yı derler.

- Her derleme [Releases](https://github.com/erendizbedev/kimgeliyo/releases) sayfasına eklenir. Telefondan bu sayfayı açıp `.apk` dosyasına dokunarak indirilir.
- Proje anahtarıyla imzalı son sürüm: [web/indir/KimGeliyo.apk](web/indir/KimGeliyo.apk).
- İş akışını elle başlatmak için Actions sekmesinde **Run workflow** düğmesi var.

APK yalnızca `arm64-v8a` (günümüz Android telefonları) için derlenir.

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
