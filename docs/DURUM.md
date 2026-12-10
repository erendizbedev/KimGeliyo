# Kim Geliyo! — Proje durumu

Tarih: 10 Aralık 2026 (Türkiye saati)
Kaynak: Fambo ile yapılan proje konuşmaları ve `notlar/sonraki-guncelleme.md` dosyası (proje dosyalarında).
Bu belge Fambo'nun isteğiyle ("Tüm detayları hem proje belleğine hem de derleme deposuna kaydet", 10 Aralık 2026) depoya eklendi.

> İmza anahtarı ve şifreleri bu belgede ve depoda yer almaz. Anahtar yalnızca proje dosyalarındaki `imza/` klasöründe durur.

## 1. Şu an yapılan iş

Dal: `claude/project-thread-68v04t` (taban: PR 22, sürüm 0.5.0). Bu belgeyi ekleyen PR, birleştirme onayı bekler.

- Premium altyapısı: yetki servisi (`src/lib/entitlements.ts`), kilitli sebepler, ücretsizde ayda 2 etkinlik sınırı, Premium davet kartları (taslak tasarımlar), yardımcı sorumlu ve özel davet kodu için veri modelinde boş alan.
- Menüye "Sorumluluk Reddi" sayfası (`src/app/(app)/yasal.tsx`, metinler `src/lib/legal.ts`): sorumluluk reddi, kullanıcılar arası ilişkiler, KVKK aydınlatma metni, gizlilik ve özel hayat, kullanım koşulları, iletişim. Taslak; hukukçu kontrolü bekliyor.
- APK istenmedi, yapılmadı. Sürüm numarası değiştirilmedi.

## 2. Birleştirme onayı bekleyen PR'lar

Hiçbiri ana dala (`main`) birleştirilmedi.

| PR | Konu | Not |
|----|------|-----|
| [#22](https://github.com/erendizbedev/KimGeliyo/pull/22) | Sürüm 0.5.0: PR 13 ve 15–21 birleşimi | Premium sayfası, takip / gizli profil, rozetler, etkinlik kapanışı ve yorumlar, geri tuşu, doğum tarihi / burç, %10 küçük arayüz. APK v0.5 teslim edildi. |
| [#23](https://github.com/erendizbedev/KimGeliyo/pull/23) | Tanıtım web sitesi (`web/`) | |
| [#24](https://github.com/erendizbedev/KimGeliyo/pull/24) | Reklam videosu sitede | Önce PR 23 birleşmeli. |
| Bu PR | Premium altyapısı, hukuki metinler, bu belge | PR 22'nin üstüne kuruldu; PR 22'den sonra birleşmeli. |

Birleştirme sırası: 22 → bu PR; 23 → 24.

## 3. Fambo'nun yapması gerekenler

- GitHub ödeme ayarı: otomatik testler ve APK derlemeleri (GitHub Actions) "ödeme başarısız ya da harcama limiti dolu" uyarısıyla başlamıyor. Ayar yeri: GitHub hesabı > Settings > Billing.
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
| 2.9 | Hesap yalnızca telefonda duruyor |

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
| 4.1 | Bazı sebepler Premium'a özel, yanında kilit | Bu PR'da yapıldı (`premium: true` alanı, listede kilit ve "Premium" etiketi) |
| 4.2 | "Yastık partisi" eklenecek, kilitli | Bu PR'da yapıldı |
| 4.3 | Kilitli olacak diğer sebepler | Karar bekliyor. Seçilince ilgili satıra `premium: true` yazmak yeter |
| 4.4 | "Balo" eklensin mi | Karar bekliyor, eklenmedi |
| 4.5 | "Kitap okuma" eklensin mi | Karar bekliyor, eklenmedi |

### 5.4 Ücretsiz / Premium kuralları, 5 madde

Fambo'nun mesajı (7 Aralık 2026 22:42, olduğu gibi):

> Normal kullanıcılar ücretsiz kullanıyorken ayda en fazla 2 event gerçekleştirebilir oluşturabilir katılımlar ücretsiz tabii ki herkesin eventhına katılabilir.
> Ve ayrıca premium kullanıcılar event oluşturduklarında toplantılarını diğer çok kişiye ulaştırmak için bir tane yardımcı event sorumlusu ekleyebilir bunu konuşacağız bunların hepsinin not al ve bu tasarım kartları var ya evet o mantıklı mesela yastık partisi premium kullanıcı seçer oluşturur orada 3-4 tane özel tasarım kartı olur seçilen kişi özel dijital olarak uygulama içinde şablon hazırlanır yani kişinin adı yazınız Belki özel davet ve buluşmalarda kullanıcılara özel kod yaratılır falan bunların hepsini not al gelecek güncellemede düzenleyeceğiz

| # | Madde | Durum (10 Aralık) |
|---|-------|-------------------|
| 5.1 | Ücretsiz kullanıcı ayda en fazla 2 etkinlik oluşturabilir | Bu PR'da yapıldı. Silmek hakkı geri vermez, ayın 1'inde yenilenir. Hesaplar telefonda durduğu için uygulama yeniden kurulursa sayaç sıfırlanır |
| 5.2 | Katılım ücretsiz | Bu PR'da korundu; yanıt ve yoklama hiçbir sınıra bağlı değil (testle güvence altında) |
| 5.3 | Premium'da 1 yardımcı etkinlik sorumlusu | Konuşma bekliyor. Yalnızca veri modelinde boş alan (`helperOrganizerId`), özellik kapalı |
| 5.4 | Premium özel tasarım kartları (3-4 kart, davetlinin adı yazılır) | Bu PR'da altyapı ve 4 taslak kart (Yastık partisi). Son tasarımlar ve hangi sebeplerde olacağı belirlenmedi |
| 5.5 | Özel davet ve buluşmalara özel kod | Karar bekliyor. Yalnızca veri modelinde boş alan (`inviteCode`), özellik kapalı |

## 6. Premium'un bugünkü durumu

- Ödeme yok. Premium sayfasındaki fiyatlar yer tutucu: aylık ₺49,99, yıllık ₺399,99 (`src/lib/premium.ts` > `PREMIUM_PRICES`). Web sitesinde "yakında".
- Ödeme sağlayıcısı bağlanınca `setPaymentProvider` ile takılır; başarılı ödemede Premium hesapta açılır (`activatePremium`).
- Şu an kimse Premium olamadığı için kilitli sebepler ve kartlar herkese kilitli görünür. Kilitli sebebe dokununca kartların önizlemesiyle bir Premium penceresi açılır.

## 7. Kontroller

- `npm run check` (tip kontrolü + lint + testler) bu dalda geçiyor.
- Yeni uçtan uca akış: `.maestro/16-premium-kilit-yasal.yaml` (emülatörde çalıştırılmadı; GitHub Actions ödeme sorunu çözülünce ya da yerel emülatörde çalıştırılabilir).
