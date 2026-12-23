# Kim Geliyo! — Proje durumu

Tarih: 10 Aralık 2026 (Türkiye saati), son güncelleme 12 Aralık 2026
Kaynak: Fambo ile yapılan proje konuşmaları ve `notlar/sonraki-guncelleme.md` dosyası (proje dosyalarında).
Bu belge Fambo'nun isteğiyle ("Tüm detayları hem proje belleğine hem de derleme deposuna kaydet", 10 Aralık 2026) depoya eklendi.

> İmza anahtarı ve şifreleri bu belgede ve depoda yer almaz. Anahtar yalnızca proje dosyalarındaki `imza/` klasöründe durur.

## Güncelleme: sürüm 0.15.0, yeni tema (12 Aralık 2026)

Fambo'nun seçimleri (12 Aralık 2026): "Yumuşak gece" renkleri, Bricolage Grotesque başlıklar, "Renkli madalyon" rozetler. Sürüm **0.15.0 (versionCode 15)**.

- Renkler ("Yumuşak gece", `src/constants/brand.ts` ve `marka.ts`): zemin `#1A1816`, yüzey `#24211E`, yükseltilmiş yüzey `#2E2A26`, çizgi `#3B3631`, yazı `#EDE6D6`, soluk yazı `#B3AB9B`, vurgu `#E8B64C` (üstündeki yazı `#1A1816`), ikincil `#9DB59A`, başarı `#93C99E`, uyarı `#EFA46B`, tehlike `#F0907E`. Tasarım: `tasarim/tema-yumusak-gece/`.
- Yazı tipleri: başlıklar Bricolage Grotesque (500), logo ve büyük sayılar Bricolage Grotesque (600), metin Inter. Anton kaldırıldı. Tasarım: `tasarim/yazi-bricolage/`.
- Yazı ölçeği (`src/constants/yazi.ts`, 6 adım): sayfa başlığı 22, bölüm başlığı 18, kart başlığı 16, metin 14, küçük yazı 12, sayaç 28. Arayüz ölçeği (0.9) bunları ayrıca küçültür.
- Rozetler "Renkli madalyon": her rozet kendi renginde dolu yuvarlak, ince açık halka, içinde koyu çizgi ikon (Sözüne sadık yeşil, Kesin gelir mavi, Gerçek dost pembe, Ortamın arananı mor). Alınmamış rozet gri, kesik halkalı ve kilitli. Adlar normal yazımla, en çok 2 satır, sabit genişlikte; yan yana adlar birbirine değmez. Tasarım: `tasarim/rozet-madalyon/`.
- Profil sırası (kendi profilin ve kişi sayfası): fotoğraf, ad, @kullanıcı adı, burç (küçük etiket: elementin renginde yuvarlak içinde burç simgesi ve burç adı), hakkında yazısı, rozetler (hakkında yoksa burçtan hemen sonra), sonra takipçi / takip / etkinlik sayıları. Burç artık rozet sırasında değil.
- Telefonda denenmedi, testler çalıştırılmadı.

## Güncelleme: sürüm 0.14.0 (12 Aralık 2026)

- Telefonda bellek bitti; her şey sunucuda. Telefonda yalnızca oturum jetonu kalır, açılışta eski yerel kayıtlar (yerel hesaplar, demo veriler, profil önbelleği, yerel profil fotoğrafları) silinir.
- Etkinlikler, davetler, yanıtlar (mazeret dahil), yoklama, kapatma, yorumlar ve tepkiler sunucudan gelir. Davet edilecek kişiler: takip ettiklerin.
- Aylık etkinlik hakkı ve Premium `GET /me/entitlement` ile sunucudan; sosyal puan ve rozetler `/me/stats` ve `/users/:id/stats` ile; ses ayarı `/me/settings` ile; profil fotoğrafı `PUT/DELETE /me/avatar` ile.
- Bildirimler uygulama içinde: davet, yanıt, iptal, kapatma, yorum. Dokununca etkinlik açılır.
- Bağlantı yokken eski veri gösterilmez; Türkçe hata ve "Tekrar dene" çıkar.
- Demo hesap ve demo arkadaş/geçmiş kaldırıldı.

## 0. Güncelleme (11 Aralık 2026, 01:35 TR)

- `main`: sürüm **0.7.0 (versionCode 7)**. PR 28 (ana ekran "Kapı zili" düğmesi, `docs/tasarim/buton-v2/` seçenek 2) ve PR 29 (demo "fambo" hesabı Premium, sınır yok; Premium kullanıcıya satın alma düğmesi gizli) PR 30 ile `main`'e birleşti.
- v0.6 ve v0.7 APK'ları teslim edildi (proje dosyalarında `apk/`). v0.7 test edilmedi.
- Depo herkese açık yapıldı (GitHub Actions ücretsiz çalışsın diye). Bu yüzden imza anahtarı ve şifreler depoya konmaz.
- Proje dosyalarındaki belgeler, tasarımlar, sesler, reklam görselleri ve test ekranları `docs/` altına eklendi. Dizin: [README.md](README.md).

Aşağıdaki bölümler 10 Aralık 23:25 durumudur.

## 1. Son durum (10 Aralık 2026, 23:25 TR)

Kodlama bitti. En güncel kod: `main` dalı (PR 22, 25, 27, 23, 26 birleştirildi), sürüm **0.6.0 (versionCode 6)**. APK'yı Fambo KimGeliyo? projesinde alacak; bu bulut çalışma alanında APK derlenmedi.

### 1.1 PR 25: Premium altyapısı ve yasal metinler (birleştirildi)

- Premium altyapısı: yetki servisi (`src/lib/entitlements.ts`), kilitli sebepler, ücretsizde ayda 2 etkinlik sınırı, Premium davet kartları (taslak tasarımlar), yardımcı sorumlu ve özel davet kodu için veri modelinde boş alan.
- Menüye "Sorumluluk Reddi" sayfası (`src/app/(app)/yasal.tsx`, metinler `src/lib/legal.ts`): sorumluluk reddi, kullanıcılar arası ilişkiler, KVKK aydınlatma metni, gizlilik ve özel hayat, kullanım koşulları, iletişim. Taslak; hukukçu kontrolü bekliyor.

> Sesler 24 Aralık 2026'da değişti (marka seti v6, 1.0.5): `docs/ses/marka-v6/README.md`. 22 Aralık seti (doğal v5, titreşim eklendi): `docs/ses/dogal-v5/README.md`. Aşağıdaki ses notları tarihçedir.

### 1.2 PR 27: Etkinlik bildirimine "kim, kim" sesi ve sürüm 0.6.0 (birleştirildi)

- Ses: "İkili ahenk" (ince çocuk sesi ile kadın sesi iki notada birlikte "kim, kim", yaklaşık 1,1 saniye). Fambo'nun seçimi, 10 Aralık 2026.
- Dosya: `assets/sounds/kim_kim.wav`; `app.json` içinde `expo-notifications` eklentisinin `sounds` listesinde. Prebuild sırasında `android/app/src/main/res/raw/kim_kim.wav` olarak pakete girer. Üretici betik: `assets/sounds/kim_kim.gen.py.txt`. Açılış sesi `assets/sounds/kapi-zili.mp3` (karşılama ekranı ve ana ekran zil menüsü): sade iki notalı kapı zili "ding-dong" (Mi-Do), 1,2 sn, tepe -12 dBFS, efektsiz; üretici `assets/sounds/kapi-zili.gen.py.txt` (5. seçenek).
- Hangi bildirim: "Etkinlik başladı" bildirimi. Etkinlik oluşturulunca başlangıç saatine telefonda kurulur (sunucu yok), organizatöre gider.
- Android bildirim kanalı: `etkinlik` yerine `etkinlik-kimkim` (Android, kanal oluşturulduktan sonra sesini değiştirmeye izin vermez). Eski `etkinlik` kanalı uygulama açılınca silinir. Kod: `src/lib/event-reminders.ts`, `src/lib/event-reminders-native.ts`.
- Sürüm: `app.json` `version` 0.6.0, `android.versionCode` 6; paket adı `com.kimgeliyo.app` aynı. v0.5 ile aynı anahtarla imzalanırsa güncelleme olarak kurulur.
- Test: `src/lib/__tests__/bildirim-sesi.test.ts`. Lisans notu: `THIRD_PARTY_NOTICES.md` (ses MBROLA tr2 Türkçe ses veritabanıyla üretildi; veritabanının kendisi uygulamada yok).
- Bilinen durum: Android 12 ve sonrasında "Alarmlar ve hatırlatıcılar" (tam saat alarmı) izni yoksa bildirim birkaç dakika gecikmeyle gelebilir. Değiştirilmedi.
- Güncelleme (11 Aralık 2026): ses "Hızlı meraklı" ile değiştirildi (orta perdede bebeksi "kim-kim?", sonda minik kuş cıvıltısı, yaklaşık 0,9 sn, tepe -6 dBFS). Fambo kimkim-v3 seçeneklerinden 6.yı seçti. Dosya `assets/sounds/kim_kim_2.wav` (üretici `kim_kim_2.gen.py.txt`); eski `kim_kim.wav` kaldırıldı. Kanal `etkinlik-kimkim-2`; eski `etkinlik` ve `etkinlik-kimkim` kanalları uygulama açılınca silinir.
- Not: Cansu madde 2.5 ("N kişiye bildirim gönderildi" yazıyor, bildirim gitmiyor) davetlilere giden bildirimle ilgili; sunucu olmadığı için davetlilere bildirim gitmiyor. PR 27 o maddeyi değiştirmedi.

## 2. PR'lar: birleştirildi (10 Aralık 2026, 23:25 TR)

Fambo'nun onayıyla ("PR'ları birleştir", 10 Aralık 2026 23:20) hepsi `main`'e birleştirme commit'iyle alındı. Birleştirme öncesi testler çalıştırılmadı (Fambo test istemedi); GitHub Actions ödeme sorunu yüzünden CI da çalışmadı.

| PR | Konu | Sonuç |
|----|------|-------|
| [#22](https://github.com/erendizbedev/KimGeliyo/pull/22) | Sürüm 0.5.0: PR 13 ve 15–21 birleşimi | Birleştirildi (`0bb0f14`) |
| [#25](https://github.com/erendizbedev/KimGeliyo/pull/25) | Premium altyapısı, yasal metinler | Birleştirildi (`9f337ec`) |
| [#23](https://github.com/erendizbedev/KimGeliyo/pull/23) | Tanıtım web sitesi (`web/`) | Birleştirildi (`7df2100`) |
| [#26](https://github.com/erendizbedev/KimGeliyo/pull/26) | Web: tasarım, slogan ve ikon iyileştirmeleri (filmsiz) | Birleştirildi (`ba556cb`) |
| [#24](https://github.com/erendizbedev/KimGeliyo/pull/24) | Web: tanıtım filmi ana sayfada | Birleştirilmeden kapatıldı (film sitede yok) |
| [#27](https://github.com/erendizbedev/KimGeliyo/pull/27) | "Kim, kim" bildirim sesi, sürüm 0.6.0, bu belge | Bu belgeyle birlikte birleştiriliyor |

Not: Deponun GitHub'daki varsayılan dalı `main` değil, `claude/project-thread-4kjcoc`. Güncel kod `main`'dedir; APK `main`'den alınmalı.

## 3. APK ve Fambo'nun yapması gerekenler

### 3.1 APK'yı engelleyenler

- GitHub Actions: işler "recent account payments have failed or your spending limit needs to be increased" uyarısıyla hiç başlamıyor (PR 25 ve PR 27'de görüldü). Ayar yeri: GitHub hesabı > Settings > Billing. Düzelirse "Android APK" iş akışı APK'yı derler; depo sırları (`KEYSTORE_BASE64` vb.) tanımlıysa yükleme anahtarıyla imzalar.
- Bulut çalışma alanı (Claude projesi): Android SDK'nın indirildiği `dl.google.com` ağ ayarlarında kapalı, bu yüzden Gradle derlemesi yapılamadı. İmza anahtarı da o çalışma alanında yok.

### 3.2 İmzalı APK (güncelleme olarak kurulacak) nasıl alınır

İmza anahtarının bulunduğu KimGeliyo? projesinde, dal `main`:

```bash
git fetch origin && git checkout main && git pull
npm ci
npx expo prebuild --platform android --clean --no-install
cd android && ./gradlew assembleRelease --no-daemon -PreactNativeArchitectures=arm64-v8a
# çıktı: android/app/build/outputs/apk/release/app-release.apk
```

Sonra APK, v0.5 ile aynı anahtarla imzalanır (`apksigner sign --ks <imza/ içindeki anahtar> ...`, ardından `apksigner verify --print-certs`). Farklı anahtarla (ör. hata ayıklama imzası) imzalanan APK telefondaki v0.5'in üstüne kurulmaz; kurmak için eski uygulamayı silmek gerekir ve hesaplar yalnızca telefonda durduğu için veriler gider. Teslim yeri: proje dosyalarında `apk/`.

### 3.3 Diğerleri

- Web sitesinde doldurulacaklar: APK indirme bağlantısı, iletişim e-postası, gizlilik ve koşullar sayfasındaki boş alanlar (unvan, adres, e-posta, tarih).
- Uygulamadaki yasal metinlerde aynı boş alanlar: `src/lib/legal.ts` içindeki `LEGAL_CONTACT`.

## 4. Fambo'nun kararını bekleyenler

1. Gizli profili takip etmek onay istesin mi? (Şu an onaysız.)
2. Kamp için ek özellik: bitiş tarihi, getirilecekler listesi ya da böyle kalsın.
3. Misyon / Hakkımızda metninin tonu: A, B ya da C.
4. Premium'a kilitlenecek diğer sebepler (madde 4.3); "Balo" (4.4) ve "Kitap okuma" (4.5) eklensin mi?
5. Özel davet kodu (5.5) ve yardımcı etkinlik sorumlusu (5.3).

Ayrıca açık soru: KimGeliyo? projesindeki eski premium işi (7 Aralık'ta kullanım sınırında durmuştu) 10 Aralık 23:00 civarında kendiliğinden devam edip bu işle çakışabilir; durdurulsun mu?

## 5. Notlar dosyası (`notlar/sonraki-guncelleme.md`, 27 madde)

Kural (Fambo, 7 Aralık 2026 22:13): her güncelleme öncesi bu dosya okunur, güncelleme buna göre yapılır.

### 5.1 Cansu — uygulama eleştirileri (v0.5), 9 madde

Kayıt olarak tutuluyor; nasıl ele alınacağı belirlenmedi.

| # | Madde |
|---|-------|
| 2.1 | Yeni hesapta arkadaş yok, arkadaş arama / ekleme yok |
| 2.2 | "Davetlerin" bölümünde herkese aynı örnek davetler; dokununca bir şey olmuyor |
| 2.3 | Zil simgesi bir şey açmıyor |
| 2.4 | Google / Apple / telefon girişi "henüz açık değil" |
| 2.5 | "N kişiye bildirim gönderildi" yazıyor, bildirim kimseye gitmiyor |
| 2.6 | Premium: "Yakında" kutusu yıllık kartın üstüne biniyor; alt yazılar butonun arkasında kalıyor |
| 2.7 | Kayıt ekranında "Apple ile üye ol" butonu yarım görünüyor |
| 2.8 | Puan cezası (−25 / +10) ürkütücü bulundu |
| 2.9 | Hesap yalnızca telefonda duruyor (0.14.0 ile çözüldü: hesap ve veriler sunucuda) |

### 5.2 Cansu — web sitesi eleştirileri (PR 23), 8 madde

Kayıt olarak tutuluyor; nasıl ele alınacağı belirlenmedi.

| # | Madde |
|---|-------|
| 3.1 | "Yakında Android'de" butonları indirme yapmıyor |
| 3.2 | E-posta / tarih / unvan / adres yer tutucuları görünüyor |
| 3.3 | Gizlilik ve koşullar sayfasının üstünde "taslak, hukukçuya kontrol ettirin" notu |
| 3.4 | Tanıtım telefon görüntülerinde test yazıları ("Merhaba Fambo", "Fambo Test", "Demo:", "Cumartesi mac") |
| 3.5 | S.S.S iPhone cevabı yetersiz |
| 3.6 | Premium fiyatı sitede "yakında", uygulamada ₺49,99 / ₺399,99 (tutarsız) |
| 3.7 | Takip / gizli profil / burç / yorum için ekran görüntüsü yok |
| 3.8 | Sosyal medya bağlantısı yok |

### 5.3 Premium kilitli sebepler, 5 madde

| # | Madde | Durum (10 Aralık) |
|---|-------|-------------------|
| 4.1 | Bazı sebepler Premium'a özel, yanında kilit | PR 25'te yapıldı (`premium: true` alanı, listede kilit ve "Premium" etiketi) |
| 4.2 | "Yastık partisi" eklenecek, kilitli | PR 25'te yapıldı |
| 4.3 | Kilitli olacak diğer sebepler | Karar bekliyor. Seçilince ilgili satıra `premium: true` yazmak yeter |
| 4.4 | "Balo" eklensin mi | Karar bekliyor, eklenmedi |
| 4.5 | "Kitap okuma" eklensin mi | Karar bekliyor, eklenmedi |

### 5.4 Ücretsiz / Premium kuralları, 5 madde

Fambo'nun mesajı (7 Aralık 2026 22:42, olduğu gibi):

> Normal kullanıcılar ücretsiz kullanıyorken ayda en fazla 2 event gerçekleştirebilir oluşturabilir katılımlar ücretsiz tabii ki herkesin eventhına katılabilir.
> Ve ayrıca premium kullanıcılar event oluşturduklarında toplantılarını diğer çok kişiye ulaştırmak için bir tane yardımcı event sorumlusu ekleyebilir bunu konuşacağız bunların hepsinin not al ve bu tasarım kartları var ya evet o mantıklı mesela yastık partisi premium kullanıcı seçer oluşturur orada 3-4 tane özel tasarım kartı olur seçilen kişi özel dijital olarak uygulama içinde şablon hazırlanır yani kişinin adı yazınız Belki özel davet ve buluşmalarda kullanıcılara özel kod yaratılır falan bunların hepsini not al gelecek güncellemede düzenleyeceğiz

| # | Madde | Durum (10 Aralık) |
|---|-------|-------------------|
| 5.1 | Ücretsiz kullanıcı ayda en fazla 2 etkinlik oluşturabilir | PR 25'te yapıldı. Silmek hakkı geri vermez, ayın 1'inde yenilenir. 0.14.0'dan beri sayaç sunucuda tutulur |
| 5.2 | Katılım ücretsiz | PR 25'te korundu; yanıt ve yoklama hiçbir sınıra bağlı değil (testle güvence altında) |
| 5.3 | Premium'da 1 yardımcı etkinlik sorumlusu | Konuşma bekliyor. Yalnızca veri modelinde boş alan (`helperOrganizerId`), özellik kapalı |
| 5.4 | Premium özel tasarım kartları (3-4 kart, davetlinin adı yazılır) | PR 25'te altyapı ve 4 taslak kart (Yastık partisi). Son tasarımlar ve hangi sebeplerde olacağı belirlenmedi |
| 5.5 | Özel davet ve buluşmalara özel kod | Karar bekliyor. Yalnızca veri modelinde boş alan (`inviteCode`), özellik kapalı |

## 6. Premium'un bugünkü durumu

- Ödeme yok. Premium sayfasındaki fiyatlar yer tutucu: aylık ₺49,99, yıllık ₺399,99 (`src/lib/premium.ts` > `PREMIUM_PRICES`). Web sitesinde "yakında".
- Ödeme sağlayıcısı bağlanınca `setPaymentProvider` ile takılır; başarılı ödemede Premium hesapta açılır (`activatePremium`).
- Şu an kimse Premium olamadığı için kilitli sebepler ve kartlar herkese kilitli görünür. Kilitli sebebe dokununca kartların önizlemesiyle bir Premium penceresi açılır.

## 7. Kontroller

- `npm run check` (tip kontrolü + lint + 217 test) PR 27 dalında 10 Aralık'ta geçti. Bu belge güncellenirken testler yeniden çalıştırılmadı.
- PR 27'de `expo prebuild` sesi `res/raw` içine koydu, sürüm 0.6.0 / 6 olarak çıktı; Android JS paketi (`expo export:embed`) derlendi. Gradle derlemesi ve telefonda dinleme yapılmadı.
- PR 25'in uçtan uca akışı: `.maestro/16-premium-kilit-yasal.yaml` (emülatörde çalıştırılmadı; GitHub Actions ödeme sorunu çözülünce ya da yerel emülatörde çalıştırılabilir).
