# Kim Geliyo! — Proje Rehberi

## Amaç
Kullanıcı organizasyon, buluşma, davet ve ev misafirliği oluşturur; takip ettiği kişileri davet eder.
Davetli linkle "Katılacağım" ya da "Katılamayacağım" (mazeretli) yanıtı verir; link WhatsApp/sosyal medyada paylaşılır.
Katılanların profilinde geri sayım görünür, buluşmadan önce hatırlatma gider. Geçmiş buluşmalar profilde zaman akışında durur.

## Teknoloji
- Expo SDK 58, React Native 0.88, React 19.3, TypeScript, Expo Router (`src/app/`)
- Hesaplar sunucuda: `src/lib/remote-auth-service.ts` → https://api.kimgeliyo.com (Cloudflare Worker, kod varsayılan dal `claude/project-thread-4kjcoc` içindeki `api/`, D1 kimgeliyo-db). Adres `src/lib/api-config.ts`.
- Kişi arama, takip istekleri, bildirimler, profil gizliliği: `src/lib/people-service.ts` (sunucu), durum `follow-context.tsx`. Kişi yalnızca kullanıcı adıyla aranır; takip bir istektir (kabul/ret); uygulamada kişisel mesaj yok.
- Her şey sunucuda: etkinlikler, davetler, yanıtlar, yorumlar (`kimgeliyo-service.ts`), Premium/aylık hak, sosyal puan, rozetler, ayarlar (`account-service.ts`), profil fotoğrafı (`PUT /me/avatar`). Ortak istek katmanı `api-client.ts`. Sunucu sözleşmesi: api deposundaki `API.md`.
- Telefonda yalnızca oturum jetonu durur (`session-store.ts`); açılışta diğer eski yerel kayıtlar silinir. Demo veri, yerel hesap, profil önbelleği yok.
- Premium durumu `GET /me/entitlement` ile sunucudan gelir (fambo, fatih test hesapları sunucuda sınırsız Premium).
- Bildirimler yalnızca uygulama içi (zil + Bildirimler); açılışta, öne gelince ve ekran odağında yenilenir, arka planda yoklama yok.
- Supabase yok. `android/` depoda yok; `expo prebuild` ile üretilir.

## Klasörler
- `src/app/(auth)` giriş, kayıt, telefon · `src/app/(app)` giriş sonrası (çekmece menü `_layout.tsx`)
- `src/components` arayüz parçaları · `src/lib` iş mantığı, testler `src/lib/__tests__`
- `src/constants/brand.ts`, `marka.ts` renk ve yazı tipi · `assets/` logo, ikon, ses, yazı tipleri

## Marka
Siyah `#0B0B0B`, koyu sarı `#F2B705`. Başlık: Anton, metin: Inter.

## Komutlar
- `npm run check` = typecheck + lint + test (CI'da da çalışır)
- `npm run build:apk` yerel APK (Android SDK gerekir)
- Paket ekleme: `npx expo install <paket>` (bulut ortamında `EXPO_OFFLINE=1` ile)

## Kurallar
- Küçük, tek konulu PR; `main`'i taban al, PR'ı `main`'e aç; CI yeşilse birleştir.
- Gizli anahtar, şifre, keystore depoya girmez. İmza anahtarı: `/mnt/project-files/imza/`. Her sürüm aynı anahtarla imzalanır.
- Yeni sürümde `app.json` içinde `version` ve `android.versionCode` artırılır.
- APK: GitHub Actions "Android APK" iş akışı (yalnızca arm64-v8a). Teslim edilen APK: `/mnt/project-files/apk/`.
- Arayüz metinleri Türkçe.
- Alt menünün ortasındaki sarı "etkinlik oluştur" zili ASLA kaldırılmaz (Doktor, 14 Ara 2026); menü tasarımı değişse de ortada durur.
- Dört ana sekme (Ana sayfa, Etkinlikler, Arkadaşlar, Profil) arası geçişte ses çalmaz (Doktor, 14 Ara 2026); titreşim de yok.
- Ses ve titreşim tek yerden: ekranlar yalnızca `dokunus('an')` çağırır (`src/lib/dokunus.ts`). Yalnızca gerçek kayıt (sentez, polifonik, bip yok); yeni ses Fambo onaylamadan girmez (24 Ara 2026, `docs/ses/marka-v6/README.md`).
- Alt menü ve zil Kapı Girişi stilinde (Fambo, 18 Ara 2026): ekranın altına sabit çubuk, yalnız ikon (dokununca yazı çıkmaz), ortada zil. Üst çubuk zil düğmesi gri yuvarlak; ana buton tek düz sarı (56 px); renk geçişli/turuncu buton yok. Sayfa başlıkları tek yazı tipi: Anton, Yazi.baslik. Ölçek telefona göre (`ekranaGoreOlcek`); satır içi yazı stilleri de `olcekli` ile ölçeklenir. Menüler sabit kalır (yüzen menüye dönülmez). Menü, zil ya da herhangi bir ekranın görünümü değişince Fambo'ya ekran görüntüsü gönderilir (web önizlemesi, numaralı).

## Jeton tasarrufu
- Bütün depoyu tarama; önce ilgili dosyayı hedefle, gerekeni oku.
- Gereksiz dosya okuma/yazma yapma, aynı işi tekrarlama.
- Uzun açıklama yok; kısa Türkçe cevap.
- CI'ı bekleme döngüsüyle izleme; tek zamanlanmış kontrol yeterli.
- Yalnızca hata veren testi tekrar çalıştır.

## Kural: yetenekler mevcut yapıyı bozmaz (Fambo, 16 Aralık 2026)
- `.claude/skills/` altındaki yetenekler (expo/skills, mobile-taste-skill) KimGeliyo'nun şu anki yapısını asla bozmaz.
- Çalışan APK'nın (v0.20) kodu, mimarisi, ayarları, bağımlılıkları (package.json), derleme ve CI dosyaları bu yeteneklerin önerileriyle değişmez.
- Öneriler önce liste ve görsel olarak Fambo'nun onayına sunulur; o seçmeden uygulamaya hiçbir şey girmez.
