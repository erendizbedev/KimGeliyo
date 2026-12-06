# Üyelik (e-posta ile kayıt) kurulumu — Supabase

Uygulama, üyelik ve profil verisi için **Supabase** kullanır (Auth + Postgres + Storage).
Aşağıdaki adımlar telefondan yapılabilir. Hepsi bir kez yapılır.

## 1. Supabase projesi aç
1. https://supabase.com/dashboard adresine gir, "Continue with GitHub" ile giriş yap.
2. **New project** → Ad: `kimgeliyo` → bir veritabanı şifresi belirle (bir yere kaydet) → bölge seç → **Create new project**.
3. Proje hazırlanınca (1-2 dk) devam et.

## 2. Veritabanı tablosunu kur
1. https://supabase.com/dashboard/project/_/sql/new adresini aç (proje seçmeni ister).
2. Depodaki `supabase/migrations/20261207000000_profiles.sql` dosyasının tamamını yapıştır → **Run**.
3. "Success. No rows returned" görünmeli.
4. Aynı şekilde `supabase/migrations/20261207010000_profil_sutun_yetkileri.sql` dosyasını yapıştır → **Run** (güvenlik sıkılaştırması).

## 3. Doğrulama e-postasında kod gönderilsin
Uygulama, e-postadaki **6 haneli kodu** ister (link değil).
1. https://supabase.com/dashboard/project/_/auth/templates
2. **Confirm signup** şablonunda konu ve gövdeyi değiştir → **Save**:
   - Konu: `Kim Geliyo! doğrulama kodun`
   - Gövde: `<h2>Kim Geliyo!</h2><p>Doğrulama kodun:</p><h1>{{ .Token }}</h1>`
3. **Reset password** şablonunda → **Save**:
   - Konu: `Kim Geliyo! şifre sıfırlama kodun`
   - Gövde: `<h2>Kim Geliyo!</h2><p>Şifre sıfırlama kodun:</p><h1>{{ .Token }}</h1>`

## 4. Anahtarları GitHub'a ekle
1. https://supabase.com/dashboard/project/_/settings/api-keys → **Publishable key** (`sb_publishable_...`) değerini kopyala.
2. Project URL: https://supabase.com/dashboard/project/_/settings/api → `https://xxxx.supabase.co`.
3. https://github.com/erendizbedev/kimgeliyo/settings/secrets/actions/new adresinde iki secret ekle:
   - `EXPO_PUBLIC_SUPABASE_URL` = Project URL
   - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = Publishable key

**Secret key** (`sb_secret_...`) ve veritabanı şifresi hiçbir yere eklenmez.

## 5. APK
Bir sonraki GitHub Actions çalışmasında APK bu değerlerle derlenir (Actions → "Android APK" → `kimgeliyo-apk`).
Secret'lar eklenmeden derlenen APK açılır ama karşılama ekranında "Sunucu ayarları bu APK'ya eklenmemiş" yazar.

## Bilinen sınırlar (Supabase ücretsiz plan, 2026-12 itibarıyla)
- 50.000 aylık aktif kullanıcı, 500 MB veritabanı, en fazla 2 aktif proje.
- 1 hafta hiç kullanılmayan ücretsiz proje duraklatılır (panelden tekrar başlatılır).
- Supabase'in yerleşik e-posta servisi **saatte 2 e-posta** gönderir. Daha fazlası için özel SMTP gerekir
  (Authentication → Emails → SMTP Settings).

## Akış
Giriş, e-posta ya da kullanıcı adı + şifre ile yapılır.
Karşılama → Hesap oluştur (ad, e-posta, şifre) → e-postadaki kod → Profil oluştur (ad, kullanıcı adı, foto) → Ana ekran.
Oturum telefonda saklanır (expo-sqlite localStorage); uygulama kapatılıp açılınca giriş açık kalır.
