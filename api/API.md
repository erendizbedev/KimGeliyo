# KimGeliyo? API sözleşmesi

Sunucu: `https://api.kimgeliyo.com` (Cloudflare Worker, D1). Bu belge uygulamanın kodlanacağı
sözleşmedir; uygulama ile birebir aynıdır (`api/src`, testler `api/test`).

Telefonda yalnızca oturum anahtarı (token) kalır. Kişiler, etkinlikler, davetler, yanıtlar,
yoklama, yorumlar, tepkiler, bildirimler, Premium/aylık hak, profil fotoğrafı ve ayarlar sunucudadır.

## 1. Genel kurallar

### 1.1 Biçim

- İstek ve yanıt gövdeleri JSON'dur (`Content-Type: application/json`). Tek istisna:
  `GET /avatars/:userId` `image/jpeg`, açık sayfalar (12) HTML döner.
- **Alan adları snake_case'tir** (istekte de yanıtta da): `starts_at`, `invitee_ids`,
  `user_id`, `comment_id`, `invite_card_id`, `app_sounds` …
  - Eski istisnalar (değiştirilmedi): `POST /auth/signup` gövdesi camelCase'tir
    (`fullName`, `birthDate`, `legacyId`); hata gövdesindeki bekleme süresi `retryAfterMs`'dir.
- **Zamanlar unix milisaniye (tam sayı, UTC)**: `created_at`, `starts_at`, `closed_at`,
  `responded_at`, `requested_at`, `resets_at` … İstekte `starts_at` ayrıca saat dilimli ISO 8601
  metni de olabilir (ör. `"2026-12-20T19:00:00+03:00"`); yanıtta her zaman ms döner.
- Kimlikler küçük harfli UUID'dir. Yoldaki kimlikler büyük harfle de gelse küçük harfe çevrilir.
  Geçersiz biçimli kimlik "bulunamadı" (404) sayılır.
- Bilinmeyen gövde alanları yok sayılır (ayarlar hariç, bkz. 6.2). Bozuk/boş JSON gövde `{}` sayılır.

### 1.2 Kimlik doğrulama

`/auth/signup`, `/auth/signin`, `/auth/reset-password`, `/auth/signout`, `/health`, `GET /avatars/:userId`
`POST /hata` (anahtar isteğe bağlı) ve açık sayfalar (12) dışındaki her
uç `Authorization: Bearer <token>` ister. Anahtar yoksa, bozuksa ya da süresi dolmuşsa:
`401 { "error": "not_signed_in" }`.

Oturum 90 gün geçerlidir; kalan süre 30 günün altına inince kullanıldıkça 90 güne uzar.

### 1.3 Hata gövdesi

```json
{ "error": "<kod>" }
{ "error": "too_many_attempts", "retryAfterMs": 12345 }     // 429; ayrıca Retry-After başlığı (saniye)
{ "error": "monthly_limit_reached", "resets_at": 1798750800000 }  // 403
```

Ortak kodlar: `401 not_signed_in`, `404 not_found` (bilinmeyen yol), `500 server_error`.

### 1.4 Ortak nesneler

**Profile** (yalnızca kişinin kendisine, `/auth/*` ve `/me/avatar` yanıtlarında):

```json
{
  "id": "uuid",
  "full_name": "Ayşe Yılmaz",
  "username": "ayse",
  "avatar_url": "https://api.kimgeliyo.com/avatars/<id>?v=<ms>" | null,
  "bio": "..." | null,
  "birth_date": "1995-04-12" | null,
  "city": "Bursa" | null,
  "favorite_reasons": ["kahve", "dogum-gunu"],
  "profile_style": { "theme": string|null, "zodiac_style": string|null, "emblem": string|null },
  "privacy": "public" | "followers" | "private"
}
```

**PersonSummary** (başka kişiler; etkinlik sahibi, davetliler, yorum yazanları dahil):

```json
{
  "id": "uuid",
  "full_name": "Ayşe Yılmaz" | null,
  "avatar_url": "https://…/avatars/<id>?v=<ms>" | null,
  "username": "ayse" | null,
  "privacy": "public" | "followers" | "private",
  "can_see_details": true,
  "follow_status": "none" | "requested" | "following",
  "follows_me": false
}
```

- `avatar_url` adresi isteğin geldiği kökene göre kurulur (`https://api.kimgeliyo.com/...` ya da
  workers.dev adresi). `?v=` fotoğraf değişince değişir; uygulama adresi önbellek anahtarı olarak
  kullanabilir.
- **Gizlilik kuralı** (`can_see_details`): kişinin kendisi, herkese açık (`public`) profil ya da
  `followers` profil + bakan kişi onu kabul edilmiş takipçi olarak takip ediyor → `true`.
  `private` profilin ayrıntılarını kendisinden başka kimse görmez.
  `can_see_details=false` iken `username` null gelir (aramada hariç). Ad ve fotoğraf her zaman açıktır.
- `follow_status`: bakan kişiden bu kişiye. `follows_me`: bu kişi bakanı (kabul edilmiş) takip ediyor mu.

**PersonView** = PersonSummary + `{ "bio": string|null, "city": string|null, "favorite_reasons": string[]|null, "profile_style": object|null, "zodiac": string|null, "followers_count": number|null, "following_count": number|null, "blocked": boolean }`
(`city` ve `favorite_reasons` de `bio` gibi yalnızca `can_see_details` ise dolu; değilse null.)
(ayrıntılar gizliyse üçü de null). `zodiac` burç anahtarıdır (`leo` …); doğum tarihi başkasına gönderilmez. `profile_style` yalnızca kişi şu an Premium ve `can_see_details` ise dolu; değilse null.

## 2. Sağlık

`GET /health` → `200 { "ok": true, "service": "kimgeliyo-api" }`

## 3. Oturum ve profil (`/auth`)

### `POST /auth/signup`
Gövde (camelCase, eski biçim): `{ "fullName": string, "username": string, "password": string, "birthDate"?: "YYYY-AA-GG"|null, "bio"?: string, "city"?: string|null, "legacyId"?: uuid }`
- `fullName`: kırpılır, 1–60 karakter. `username`: kırpılır, küçük harfe çevrilir, `^[a-z0-9_.]{3,20}$`.
  `password`: 8–128 karakter. `birthDate`: 1900 ve sonrası, Türkiye saatine göre bugün ya da önce.
  `bio`: satır sonları sadeleştirilir, en çok 150 karakter, boşsa null. `legacyId`: telefondaki eski
  hesabın kimliği; boştaysa korunur. `city` (isteğe bağlı): kırpılır, aradaki boşluklar teke iner,
  en çok 40 karakter, boşsa null (`400 invalid_city`).
- `201 { "token": string, "user": Profile, "recovery_code": string }` — `recovery_code` (kurtarma kodu)
  yalnızca bu yanıtta bir kez görünür; sunucuda sadece özeti tutulur (bkz. "Kurtarma kodu").
- Hatalar: `400 missing_name`, `400 invalid_username`, `400 weak_password`, `400 invalid_birth_date`,
  `400 bio_too_long`, `409 username_taken`, `429 too_many_attempts` (bir IP'den saatte 10 hesap).

### `POST /auth/signin`
Gövde: `{ "username": string, "password": string }` → `200 { "token": string, "user": Profile }`
- Hatalar: `401 invalid_credentials` (olmayan kullanıcı ve yanlış şifre aynı), `429 too_many_attempts`
  (kullanıcı adı başına 5, IP başına 30 serbest hata; sonra bekleme 30 sn'den ikiye katlanarak en çok 15 dk).

### `GET /auth/me` → `200 { "user": Profile, "has_recovery_code": boolean }`

### Kurtarma kodu (şifremi unuttum)
Hesapta e-posta/telefon yok; şifre yalnızca kurtarma koduyla sıfırlanır. Kod 20 karakterdir
(`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, 100 bit), `XXXXX-XXXXX-XXXXX-XXXXX` biçiminde gösterilir.
Girişte büyük/küçük harf, tire ve boşluk fark etmez. Sunucuda yalnızca SHA-256 özeti tutulur;
kod her yanıtta yalnızca bir kez döner, telefonda saklanmamalıdır.

#### `POST /auth/recovery-code` (oturum gerekir) → `200 { "recovery_code": string }`
Yeni kod üretir; eski kod hemen geçersiz olur.

#### `POST /auth/reset-password`
Gövde: `{ "username": string, "recovery_code": string, "new_password": string }`
→ `200 { "token": string, "user": Profile, "recovery_code": string }`
- Başarıda: şifre değişir, kod tek kullanımlık olduğu için yenisi üretilip bir kez döner, kişinin
  **bütün oturumları kapanır** ve yeni bir oturum açılır.
- Hatalar: `400 weak_password` (8–128 karakter), `400 invalid_recovery` (olmayan kullanıcı, kodu
  olmayan hesap ve yanlış kod aynı), `429 too_many_attempts` (girişle aynı kural: kullanıcı adı başına
  5, IP başına 30 serbest hata; sayaçlar girişten ayrıdır).

### `PATCH /auth/me`
Gövde (hepsi isteğe bağlı, snake_case): `{ "full_name"?, "username"?, "birth_date"?, "bio"?, "city"?, "favorite_reasons"?, "profile_style"?, "privacy"? }`
→ `200 { "user": Profile }`. Kurallar signup ile aynı; `birth_date`/`bio` null ya da "" ile silinir.
- Hatalar: `400 missing_name`, `400 invalid_username`, `409 username_taken`, `400 invalid_birth_date`,
  `400 bio_too_long`, `400 invalid_privacy`, `400 invalid_city`, `400 invalid_favorite_reasons`.
- `city`: signup ile aynı; null ya da boş metin siler. `favorite_reasons` (sevdiği etkinlikler): en çok 3,
  tekrarsız, geçerli sebep anahtarı (`POST /events` ile aynı liste); `[]` ya da null siler. Profile'da
  her zaman dizi döner (yoksa `[]`).
- `profile_style`: `theme` gun-batimi|okyanus|orman|gece-moru|altin|kiraz, `zodiac_style` altin|neon|yildiz,
  `emblem` tac|alev|elmas|yildiz. Gönderilmeyen alan kalır, null siler; `profile_style: null` hepsini siler.
  `400 invalid_profile_style`; Premium değilse `403 premium_required` (hepsini temizlemek ve aynı değeri göndermek serbest).
- Premium test kullanıcı adlarına (`fambo`, `fatih`, `kimgeliyo`; büyük/küçük harf fark etmez) sonradan geçilemez:
  ad zaten sizin değilse `409 username_taken` (sebep belirtilmez). Bu adlarla kayıt olmak serbesttir.

### `POST /auth/signout` → `200 { "ok": true }` (anahtar geçersizleşir; anahtarsız da 200).

### `DELETE /auth/me` `{ "password": string }` → `200 { "ok": true }`
Hesabı ve bütün verileri kalıcı siler (kurduğu etkinlikler, yanıtlar, yorumlar, şikâyetler, geri bildirimler, hata kayıtları dahil).
Kapanmamış kendi etkinliklerinin davetlilerine `event_cancelled` gider (`user: null`). Kullanılmış Premium kodu kullanılmış kalır.
- Hatalar: `403 wrong_password`, `429 too_many_attempts` (sayaç giriş ve `/hesap-sil` ile ortak: 5 hatadan sonra artan bekleme).

## 4. Kişiler (`/users`)

Kişi **yalnızca kullanıcı adıyla** bulunur. Takip **istek → kabul** iledir. Kişisel mesajlaşma yoktur.

### `GET /users/search?q=<metin>`
`q` kırpılır, küçük harfe çevrilir, baştaki `@` atılır; 2–20 karakter değilse `{ "users": [] }`.
Tam eşleşme (gizlilik ne olursa olsun) önce, sonra bu harflerle **başlayan herkese açık** hesaplar,
kullanıcı adına göre; en çok 20; kişinin kendisi hariç. Aramada `username` her zaman doludur.
→ `200 { "users": PersonSummary[] }`
- Hatalar: `429 too_many_attempts` (kişi başına saatte 300 arama; 2 karakterden kısa ya da 20'den
  uzun, boş dönen aramalar sayılmaz).

### `GET /users/:id` → `200 { "user": PersonView }` · `404 user_not_found`

### `POST /users/:id/follow`
Herkese açık (`public`) hesapta takip anında başlar, istek ve bildirim oluşmaz → `"following"`
(Fambo, 19 Ara 2026). Gizli ve yalnız takipçilere açık hesaplarda takip isteği gönderir (karşı tarafa
`follow_request` bildirimi) → `"requested"`. Zaten istek varsa ya da takip ediliyorsa bir şey yapmaz. → `200 { "follow_status": "requested" | "following" }`
- Hatalar: `404 user_not_found`, `400 cannot_follow_self`, `429 too_many_attempts` (saatte 100 istek;
  aynı kişiye 24 saatte en çok 3 yeni istek). Bekleyen isteği tekrarlamak sınırı harcamaz.

### `DELETE /users/:id/follow`
Bekleyen isteği geri çeker (okunmamış istek bildirimi de silinir) ve/veya takibi bırakır.
→ `200 { "follow_status": "none" }` · `404 user_not_found` (geçersiz biçimli kimlik), `400 cannot_follow_self`

### `GET /users/:id/stats` → `200 Stats` (bkz. 6.4)
- Hatalar: `404 user_not_found`, `403 profile_hidden` (`can_see_details` false ise).

### `POST /users/:id/block` → `200 { "blocked": true }` · `DELETE /users/:id/block` → `200 { "blocked": false }`
### `GET /me/blocks` → `200 { "users": PersonSummary[] }` (yeni önce, en çok 500)
- Engel iki yönlü takibi ve istekleri siler. İki taraf birbirini aramada görmez, takip/davet edemez, birbirinin
  bağlantısıyla katılamaz; aralarında bildirim ve push gitmez. Engellenen, engelleyeni `GET /users/:id`'de 404 görür;
  engelleyen `blocked: true` ve ayrıntısız (`can_see_details: false`) görür. Engellenenin yorumları engelleyene dönmez. Ortak etkinlikler durur.
- Hatalar: `404 user_not_found`, `400 cannot_block_self`.

### `POST /reports`
`{ "target_type": "user"|"comment"|"event", "target_id": uuid, "reason": "spam"|"taciz"|"uygunsuz"|"sahte"|"diger", "note"?: string (≤500) }`
→ `201 { "ok": true }`; aynı hedefe tekrar `200` (tek kayıt). Kayıtlar D1 `reports` tablosunda.
- Hatalar: `400 invalid_report` (kendini şikâyet dahil), `404 target_not_found` (göremediği hedef dahil), `429 too_many_attempts` (günde 20).

## 5. Takip ve bildirimler (`/me`)

### `GET /me/follow-requests` → `200 { "requests": (PersonSummary & { "requested_at": ms })[] }` (yeni önce, en çok 500)
### `POST /me/follow-requests/:id/accept` → `200 { "ok": true }` (isteyene `follow_accepted` bildirimi) · `404 request_not_found`
### `POST /me/follow-requests/:id/reject` → `200 { "ok": true }` (sessiz; bildirim yok) · `404 request_not_found`
### `DELETE /me/followers/:id` → `200 { "ok": true }` (takipçiyi çıkarır) · `404 user_not_found` (geçersiz kimlik)
### `GET /me/following` · `GET /me/followers` → `200 { "users": PersonSummary[] }` (yeni önce, en çok 500)

### `GET /me/notifications`
En yeni 50 bildirim ve okunmamış sayısı:

```json
{
  "notifications": [
    {
      "id": "uuid",
      "type": "follow_request" | "follow_accepted" | "event_invite" | "event_rsvp" | "event_cancelled" | "event_closed" | "event_comment" | "event_reaction" | "event_updated" | "event_dispute" | "event_dispute_result" | "event_ring" | "event_capsule",
      "created_at": 1765454400000,
      "read": false,
      "user": PersonSummary | null,
      "event": { "id": "uuid" | null, "title": "Kahve içelim" } | null,
      "rsvp": "going" | "notGoing" | null
    }
  ],
  "unread": 3
}
```

| type | kime | `user` | `event` | `rsvp` |
|---|---|---|---|---|
| `follow_request` | istek alan | isteyen | null | null |
| `follow_accepted` | isteği kabul edilen | kabul eden | null | null |
| `event_invite` | her davetli (etkinlik kurulunca) | sahip | `{id,title}`; etkinlik silindiyse null | null |
| `event_rsvp` | sahip (davetli yanıtını **değiştirince**) | yanıtlayan | `{id,title}` / null | `going` \| `notGoing` |
| `event_cancelled` | her davetli (sahip **kapanmamış** etkinliği silince) | sahip | `{ "id": null, "title": "<silinen başlık>" }` | null |
| `event_closed` | kapanışta "geldi" sayılan davetliler | sahip | `{id,title}` / null | null |
| `event_updated` | her davetli (saat ya da yer değişince) | sahip | `{id,title}` / null | null |
| `event_dispute` | sahip (davetli yoklamaya itiraz edince) | itiraz eden | `{id,title}` / null | null |
| `event_dispute_result` | itiraz eden; ek alan `accepted: boolean` | sahip | `{id,title}` / null | null |
| `event_ring` | zili çalınan davetli | zili çalan | `{id,title}` / null | null |
| `event_capsule` | kapsül açılınca sahip ve katılanlar | sahip | `{id,title}` / null | null |
| `event_comment` | sahip ve diğer katılanlar (yazan hariç) | yorumu yazan | `{id,title}` / null | null |

Bilinmeyen türler gelebilir; uygulama bilmediklerini göstermez. Kişi silinmişse `user` null olur.

### `POST /me/notifications/read` → `200 { "ok": true }` (hepsini okundu yapar)
### `POST /me/notifications/:id/read` → `200 { "ok": true }` (tek bildirim; zaten okunduysa da 200) · `404 notification_not_found` (yok ya da başkasının)

## 6. Hesap verileri (`/me`)

### 6.1 Profil fotoğrafı

#### `PUT /me/avatar`
Gövde: `{ "data": "<base64 JPEG>" }` (isteğe bağlı `data:image/jpeg;base64,` öneki kabul edilir).
Uygulama fotoğrafı en çok 256 px'e küçültüp JPEG gönderir.
- Kod çözülmüş boyut **en çok 150 KB (153 600 bayt)**, ilk baytlar `FF D8 FF` olmalı.
- → `200 { "user": Profile }` (yeni `avatar_url` ile; her yüklemede `?v=` değişir)
- Hatalar: `400 invalid_image` (yok, base64 değil, JPEG değil ya da çok büyük),
  `429 too_many_attempts` (saatte 30 yükleme).

#### `DELETE /me/avatar` → `200 { "user": Profile }` (`avatar_url: null`)

#### `GET /avatars/:userId` (oturum gerekmez)
→ `200`, gövde JPEG baytları, `Content-Type: image/jpeg`, `Cache-Control: public, max-age=86400`.
`?v=` parametresi yok sayılır (yalnızca önbellek için). Yoksa `404 { "error": "avatar_not_found" }`.

### 6.2 Ayarlar

#### `GET /me/settings` → `200 { "settings": { "app_sounds": true } }`
- `app_sounds`: "Uygulama sesleri" (ses-tercih.ts), varsayılan `true`.

#### `PATCH /me/settings`
Gövde: değiştirilecek ayarlar, ör. `{ "app_sounds": false }` → `200 { "settings": {...tümü} }`.
- Bilinmeyen ad ya da boolean olmayan değer → `400 invalid_settings` (hiçbiri yazılmaz). `{}` geçerlidir.

### 6.3 Premium ve aylık hak

#### `GET /me/entitlement`

```json
{
  "premium": true,
  "source": "test" | "store" | "code" | "none",
  "monthly_limit": 2 | null,
  "used_this_month": 1,
  "period": "2026-12",
  "resets_at": 1798750800000
}
```

- Premium: kullanıcı adı `fambo`, `fatih` ya da `kimgeliyo` (büyük/küçük harf fark etmez) → `source: "test"`;
  ya da süresi geçmemiş (`expires_at` null ya da gelecekte) `entitlements` satırı → `"store"`
  (`plan = "kod"` ise `"code"`).
- `monthly_limit`: ücretsizde 2, Premium'da null (sınırsız).
- `used_this_month`: bu ay **oluşturulan** etkinlik sayısı (Premium'da da sayılır). Silmek hakkı geri vermez.
- `period` ve ay sınırı **Türkiye saatine (Europe/Istanbul, UTC+3)** göredir; `resets_at` bir sonraki
  ayın 1'i 00:00 Türkiye saatidir (ms).

#### `POST /me/premium-code` `{ "code": "KG-XXXX-XXXX-XXXX" }`

→ `200 { "premium": true, "source": "code", "expires_at": ms | null }` (null = ömür boyu)
· `400 invalid_code` · `409 code_used` · `429 too_many_attempts` (kişi başına saatte 5 deneme).

- Tek kullanımlık kod: 12 karakter, alfabe `23456789ABCDEFGHJKMNPQRSTUVWXYZ`. Büyük/küçük harf, boşluk,
  tire ve `KG` öneki fark etmez. Sunucuda yalnızca `SHA-256("KG-" + 12 karakter)` saklanır (`premium_kodlari`).
- Süreli kod mevcut kod süresine eklenir; ömür boyu kod süreyi kaldırır.
- Üretim: `node scripts/kod-uret.mjs --adet N --gun <gün|omur> --grup <ad> --cikti <klasör>`;
  `.sql` dosyası `wrangler d1 execute kimgeliyo-db --remote --file` ile yüklenir, `.csv` gizli kalır.

### 6.4 Sosyal puan ve rozetler

#### `GET /me/stats` (her zaman) · `GET /users/:id/stats` (yalnızca `can_see_details` ise; değilse `403 profile_hidden`)

```json
{
  "stats": {
    "score": 130, "invited": 4, "organized": 0, "kept": 3, "broke": 0,
    "declined_with_excuse": 0, "declined_no_excuse": 0, "organizers": 1, "keep_rate": 1
  },
  "badges": [ Badge ],
  "next_badge": Badge | null
}
```

`Badge = { key, name, condition, min_score, min_kept, min_keep_rate, min_organizers, min_invited }`
(`badges` kazanılanlar, liste sırasıyla; `next_badge` henüz alınmamış ilk rozet).

Formül (social-score.ts / badges.ts ile aynı): puan 100'den başlar; yalnızca **kapanmış**
etkinlikler kapanış sırasıyla işlenir: katılıyorum+geldi = etkinlik puanı (sebep kademesi: Evde +10,
Dışarıda +15, Hareket/doğa +20, Büyük gün +25) × o anki en yüksek rozet çarpanı (Sözüne sadık x1,25,
Kesin gelir x1,5, Gerçek dost x1,75, Ortamın arananı x2), katılıyorum+gelmedi −25 (çarpılmaz), mazeretli
katılamıyorum 0, mazeretsiz katılamıyorum −2, yanıtsız 0; puan 0'ın altına inmez.
Organizatör, kapattığı ve en az 1 kişinin geldiği her etkinlik için: (etkinlik puanı + gelen×2 [en çok 15]
+ katılım bonusu [gelen/söz veren ≥0,9 → 10, ≥0,7 → 5]) × yoğunluk çarpanı (1–4 gelen x1, 5–9 x2, 10+ x3).
`stats.organizer_points` bu kısmın toplamıdır (puana dahil). Ayrıntı: src/stats.ts.
`invited` tüm davetler (kapanmamışlar dahil), `organized` düzenlediği etkinlikler, `organizers`
sözünü tuttuğu farklı sahip sayısı, `keep_rate = kept / (kept + broke)` (söz yoksa 0).
Rozetler: `sozune-sadik` (≥130 puan, ≥3 gelme), `kesin-gelir` (≥180, ≥8 gelme, oran ≥0.9),
`gercek-dost` (≥250, ≥5 farklı sahip), `ortamin-aranani` (≥300, ≥20 davet).

#### `GET /me/score-history` (Premium; değilse `403 premium_required`)
```json
{
  "start": 100,
  "items": [{ "event_id", "title", "reason", "at": ms, "role": "guest"|"organizer",
              "outcome": "kept"|"broke"|"declined_with_excuse"|"declined_no_excuse"|"organized",
              "delta", "score", "owner": PersonSummary | null }],
  "months": [{ "month": "2026-12", "delta", "score" }],
  "kept_for": [PersonSummary & { "count" }],
  "came_to_me": [PersonSummary & { "count" }]
}
```
`/me/stats` ile aynı hesap döngüsü: son `score` ona eşittir, `delta` 0 tabanı uygulanmış gerçek değişimdir.
`items` yeni önce, en çok 200 (yanıtsız davet girmez; `owner` düzenleyicide null). `months` eski→yeni, Türkiye saati,
yalnızca kaydı olan aylar, en çok 24. Kişi listeleri en çok 10; aramızda engel olanlar girmez.

### 6.5 Telefon bildirimi (push)

#### `PUT /me/push-token`
Gövde: `{ "token": "<FCM cihaz anahtarı>", "platform": "android", "channel": "sosyal-v2" }` → `200 { "ok": true }`.
`channel` isteğe bağlı: uygulama sürümünün Android kanalı; yoksa ya da geçersizse `sosyal-v1`.
Aynı anahtar başka hesaptaysa bu hesaba geçer; hesap başına en çok 10 anahtar (eskiler silinir).
Hata: `400 invalid_push_token`.

#### `DELETE /me/push-token`
Gövde: `{ "token": "..." }` → `200 { "ok": true }` (uygulama çıkıştan önce çağırır).

`follow_request`, `follow_accepted`, `event_reaction`, `event_invite`, `event_rsvp`, `event_cancelled`, `event_updated`, `event_ring` ve `event_capsule` bildirimleri uygulama içine yazıldıktan sonra
FCM HTTP v1 ile telefona da gönderilir (`ctx.waitUntil`, hata isteği bozmaz). Android kanalı
anahtarla kaydedilen `channel` (`event_ring` her zaman `zil-v1`); `data`: etkinlikte `eventId`, takipte ve iptalde `open: "bildirimler"` (iptalde ikisi birden; hesap silmede birden çok etkinlik gittiyse yalnızca `open`). İstek başına en çok 45 telefon. Geçersiz anahtar silinir.
Gizli değer `FCM_SERVICE_ACCOUNT` (Firebase servis hesabı JSON'u) yoksa push gönderilmez.

## 7. Etkinlikler (`/events`)

### 7.1 Kurallar

- **Görünürlük**: etkinliği yalnızca sahibi ve davetlileri görür. Başka herkese (ve olmayan ya da
  bozuk kimliğe) her uçta `404 event_not_found`.
- **Davet**: sahip yalnızca **takip ettiği** (kabul edilmiş takip: sahip → kişi) kişileri davet eder;
  kendini davet edemez. Davetli zorunlu değildir; sonradan eklenebilir
  (`/invitees`) ya da kişi bağlantıyla katılır (`/events/join`). Takip sonradan bırakılsa da
  mevcut davet geçerli kalır.
- **Yanıt**: her davetli kendi yanıtını verir (`going` / `notGoing` + isteğe bağlı mazeret).
  Sahip davetli adına yanıt vermez. Etkinlik saati geçse de kapanana kadar yanıt değişebilir;
  parolalı etkinlikte başlayınca kilitlenir (`409 rsvp_locked`, `can_rsvp: false`).
  `going` dışına geçince yoklama işareti silinir.
- **Yoklama ve kapanış**: etkinlik saati geldikten sonra (`starts_at <= şimdi`) sahip "katılıyorum"
  diyenleri geldi/gelmedi işaretler ve etkinliği kapatır. Kapanışta işaretsiz `going` → geldi
  (`attended: true`). Kapanınca yanıt ve yoklama **donar** (`409 event_closed`).
- **Katılan** (`isParticipant`): sahip ya da `going` + `attended: true`.
  **Destekçi** (`canSupport`): sahip ya da `going` + `attended` false değil.
- **Yorumlar**: yalnızca kapanmış etkinlikte, yalnızca katılanlar yazar. Yorumu yazan ya da sahip siler.
  Kişisel mesajlaşma yoktur; yorumlar dışında yazı alanı yoktur.
- **Tepkiler** (`like`, `heart`, aç/kapa): etkinliğe — destekçiler, kapanmadan önce de;
  yoruma — yalnızca kapanmış etkinlikte, katılanlar.
- **Parola** (isteğe bağlı): sahip kurarken `parola` verir; sunucu yalnızca tuzlu PBKDF2 karmasını
  saklar, hiçbir uçta parola ya da karma dönmez (`has_parola`). Etkinlik başlayınca davetli parolayı
  `POST /events/:id/parola` ile girer; doğruysa girdiği an kaydedilir ve geldi işaretlenir.
  Etkinlik başladıktan sonra parolayı girmemiş işaretsiz `going` **gelmedi** görünür (`attended: false`);
  parolayı girerse ya da sahip "geldi" işaretlerse düzelir. Parola girişi başlangıçtan 15 dakika sonra
  kapanır (`parola_closes_at`).
- **Premium**: kilitli sebep (`yastik-partisi`) ve davet kartı Premium ister; ücretsizde ayda 2 etkinlik.

### 7.2 Event nesnesi

```json
{
  "id": "uuid",
  "owner": PersonSummary,
  "my_role": "owner" | "invitee",
  "reason": "kahve",
  "title": "Kahve içelim",
  "starts_at": 1765458000000,
  "location": { "name": "Kafe", "address": "Moda" } | null,
  "details": "",
  "notes": "",
  "created_at": 1765454400000,
  "closed_at": null,
  "needs_closing": false,
  "invite_card_id": null,
  "helper_organizer_id": null,
  "invite_code": null,
  "invite_url": null,
  "series": null | { "id": "uuid", "repeat": "weekly"|"biweekly"|"monthly", "active": true, "next_starts_at": 1766062800000 | null },
  "capsule": null | { "opens_at": 1796994000000, "add_until": 1766070000000, "count": 3, "mine": true, "open": false },
  "has_parola": false,
  "parola_closes_at": null,
  "my_parola_ok": false,
  "invitees": [
    PersonSummary & {
      "rsvp": "pending" | "going" | "notGoing",
      "excuse": "Hastayım" | null,
      "attended": true | false | null,
      "responded_at": 1765455000000 | null,
      "parola_ok": true | false | null,
      "dispute": null | "open" | "accepted" | "rejected",
      "can_ring": false,
      "ring_next_at": 1765458300000 | null
    }
  ],
  "counts": { "going": 1, "not_going": 0, "pending": 1 },
  "guests": [{ "id": "uuid", "name": "Can", "rsvp": "going" | "notGoing", "responded_at": 1765455000000 }],
  "guest_counts": { "going": 1, "not_going": 0 },
  "reactions": { "heart": { "count": 0, "mine": false, "users": [] }, "like": { "count": 2, "mine": true, "users": [Person, Person] }, "eyes": { "count": 0, "mine": false, "users": [] } },
  "comments": [
    {
      "id": "uuid",
      "author": PersonSummary,
      "text": "Harikaydı",
      "created_at": 1765465200000,
      "reactions": { "heart": { "count": 1, "mine": true, "users": [] }, "like": { "count": 0, "mine": false, "users": [] }, "eyes": { "count": 0, "mine": false, "users": [] } },
      "can_delete": true
    }
  ],
  "permissions": {
    "can_rsvp": false,
    "can_mark_attendance": false,
    "can_close": false,
    "can_delete": true,
    "can_comment": false,
    "can_support": true,
    "can_react_to_comments": false,
    "can_edit": true,
    "can_invite": true,
    "can_dispute": false,
    "can_stop_series": false,
    "can_add_capsule": false
  }
}
```

- `needs_closing`: kapanmamış ve `starts_at <= şimdi` (yoklama bekliyor).
- `invitees`: davet sırasıyla. `excuse` yalnızca **sahibe ve mazereti yazan kişiye** görünür;
  diğer davetlilere null gelir.
- `image_url`: etkinlik görseli (kapak) `https://…/events/<id>/image?v=<ms>` ya da null. Adres oturumla
  okunur (`Authorization` başlığı gerekir).
- `has_parola`: etkinliğin parolası var mı. `my_parola_ok`: bakan davetli parolayı girdi mi (sahipte hep false).
  `invitees[].parola_ok`: yalnızca **sahibe ve kişinin kendisine**; diğerlerine null.
- `comments`: eskiden yeniye.
- `helper_organizer_id`: yer tutucu, şimdilik hep null.
- `invite_code`, `invite_url` (`https://api.kimgeliyo.com/d/<kod>`): yalnızca sahibe; bağlantı yoksa ve diğerlerine null.
- `guests`: bağlantıdan uygulamasız yanıt verenler; `counts`/`invitees`'a, puana ve yoklamaya girmez.
- `series`: tek seferlikse null. `next_starts_at`: bu etkinlikten sonraki tekrar; seri durduysa null. `can_stop_series` = sahip ve seri sürüyor.
- `invitees[].can_ring`: bakan kişi bu davetlinin zilini çaldırabilir mi (ara hariç); `ring_next_at`: ara dolana kadar bekleme anı.
- `capsule`: yalnızca kapanmış etkinliğin katılanlarına; fotoğraf yoksa ve bırakma süresi dolduysa null.
- `invitees[].dispute`: yalnızca sahibe ve kişinin kendisine; diğerlerine null.
- `permissions` (bakan kişiye göre, kolaylık için): `can_rsvp` = davetli ve kapanmamış;
  `can_mark_attendance` = `can_close` = sahip, kapanmamış ve saat gelmiş; `can_delete` = sahip;
  `can_comment` = `can_react_to_comments` = kapanmış ve katılan; `can_support` = destekçi;
  `can_edit` = sahip, kapanmamış ve başlamamış; `can_invite` = sahip ve kapanmamış; `can_dispute` = aşağıdaki itiraz koşulları.

Değiştiren her uç (rsvp, attendance, close, comments, reactions, yorum silme) güncel etkinliği
`{ "event": Event }` olarak döner.

### 7.3 Uçlar

#### `GET /events?scope=all|upcoming|past`
Benim etkinliklerim (sahibi olduklarım + davet edildiklerim). `scope` varsayılan `all`;
`upcoming`: `starts_at > şimdi`, `past`: `starts_at <= şimdi` (kapanmış olsun olmasın).
Sıra her zaman `starts_at` artan (yakın önce; uygulama geçmişi kendisi ters çevirir). En çok 500
(`past`'ta en yeni 500).
→ `200 { "events": Event[] }` · `400 invalid_scope`

#### `GET /events/:id` → `200 { "event": Event }` · `404 event_not_found`

#### `POST /events`
Gövde:

```json
{
  "reason": "kahve",
  "title": "Kahve içelim",
  "starts_at": 1765458000000,
  "invitee_ids": ["uuid", "uuid"],
  "location": { "name": "Kafe", "address": "Moda" },
  "details": "",
  "notes": "",
  "invite_card_id": null,
  "parola": "kahve42"
}
```

- `title`, `details`, `notes`, `location.name/address` kırpılır. Boş başlık → sebebin adı
  (ör. `"Halı saha"`). Ad ve adres ikisi de boşsa ya da `location` nesne değilse `location: null`.
- `invitee_ids` tekrarları atılır; sıra korunur.
- Denetim sırası ve hatalar (ilk hata döner):
  1. `400 invalid_reason` — sebep listede yok (event-reasons.ts anahtarları); gövde `{ error, reasons: string[] }` geçerli anahtarları da verir
  2. `400 invalid_starts_at` — `starts_at` sayı (ms) ya da ayrıştırılabilen ISO metni değil
  3. `400 starts_at_in_past` — `starts_at < şimdi − 60 sn`
  4. `400 invalid_invitees` — `invitee_ids` dizi değil (boş, null ya da yok olabilir)
  5. `400 title_too_long` — başlık 80 karakterden uzun
  6. `400 details_too_long` / `400 notes_too_long` — 2000 karakterden uzun
  7. `400 location_too_long` — ad ya da adres 200 karakterden uzun
  7a. `parola` (isteğe bağlı; null, `""` ya da yok → parolasız; kırpılır): `400 invalid_parola` (metin değil),
     `400 parola_too_short` (4 karakterden kısa), `400 parola_too_long` (64 karakterden uzun)
  8. `400 invalid_invitees` — dizide UUID olmayan öğe var
  9. `400 too_many_invitees` — tekrarlar atıldıktan sonra 200'den fazla kişi
  10. `400 invalid_invitees` — listede kendisi ya da sahibin takip etmediği (kabul edilmemiş istek dahil) kişi var
  11. `400 invalid_invite_card` — `invite_card_id` metin değil
  12. `403 premium_required` — ücretsiz kullanıcı kilitli sebep ya da herhangi bir davet kartı seçti
  13. `400 invalid_invite_card` — Premium ama kart bu sebebe ait değil ya da bilinmiyor
  14. `429 too_many_attempts` — saatte 30 etkinlik (kişi başına)
  15. `403 monthly_limit_reached` (+`resets_at`) — ücretsizde bu ay 2 etkinlik kuruldu
- Reddedilen istekler aylık hakkı tüketmez.
- `repeat` (isteğe bağlı): `weekly`|`biweekly`|`monthly`|null; bkz. 7.4. `400 invalid_repeat`; Premium değilse `403 premium_required`.
- `invite_card_id` (null, `""` ya da yok → kartsız). Kartlar (invite-cards.ts):
  `yastik-partisi`: `yastik-gece-yarisi`, `yastik-pamuk`, `yastik-kavga`, `yastik-film-gecesi`;
  `nisan`: `nisan-sampanya`; `dugun`: `dugun-fildisi`; `kina`: `kina-bordo`;
  `dogum-gunu`: `dogum-konfeti`; `mezuniyet`: `mezuniyet-kep`;
  `kahvalti`: `kahvalti-cay`; `hali-saha`: `hali-saha-isik`; `sinema`: `sinema-perde`;
  `kahve`: `kahve-fincan`; `konser`: `konser-sahne`; `kamp`: `kamp-yildiz`;
  `oyun-gecesi`: `oyun-zar`.
- Başarı: `201 { "event": Event }`; her davetliye `event_invite` bildirimi.

#### `PATCH /events/:id`
Sahip, başlamadan. İsteğe bağlı `title`, `starts_at`, `location` (null siler), `details`, `notes`; doğrulama ve kodlar kurulumla aynı.
Saat ya da yer gerçekten değişince davetlilere `event_updated`; yanıtlar korunur. → `200 { "event": Event }`
- Hatalar: `404 event_not_found`, `403 not_owner`, `409 event_closed`, `409 already_started`, `429 too_many_attempts` (saatte 60).

- `repeat`: kural seriyi değiştirir ya da tek etkinliği seriye çevirir (`400 invalid_repeat`, Premium değilse `403 premium_required`;
  aynı kuralı yeniden göndermek serbest). `null` seriyi durdurur: Premium gerekmez; gövdede tek başına ise başlamış ya da kapanmış etkinlikte de olur.
- Son tekrarın saati değişince sonraki tekrarlar yeni saati izler.

#### `GET /events/:id/series`
Sahip ve bu etkinliğin davetlileri. → `200 { "series", "events": [{ "id", "title", "starts_at", "closed_at": ms|null, "came", "going" }], "people": [PersonSummary & { "invited", "came", "missed", "declined" }] }`
- `events` yeni önce, en çok 52 (açık tekrar da görünür); `people` yalnızca bunların kapanmış olanlarını sayar.
- Hatalar: `404 event_not_found`, `404 no_series`.

#### `POST /events/:id/invitees` `{ "invitee_ids": uuid[] }`
Sahip, kapanmamış etkinliğe davetli ekler (takip kuralı aynı; zaten davetli olan yok sayılır); yenilere `event_invite`. → `200 { "event": Event }`
- Hatalar: `404`, `403 not_owner`, `409 event_closed`, `400 invalid_invitees` (boş liste dahil), `400 too_many_invitees` (toplam 200).

#### `POST /events/:id/invite-link` · `DELETE /events/:id/invite-link` → `200 { "event": Event }`
Sahip. POST kod yoksa üretir, varsa aynısını döner (`409 event_closed`); DELETE kodu iptal eder (kapalıyken de). `404`, `403 not_owner`.

#### `POST /events/join` `{ "code": string }` → `200 { "event": Event }`
Üye kodla davetli (`pending`) olur; zaten davetli/sahipse aynen döner.
- Hatalar: `404 invalid_invite_code` (yok, iptal, engel), `409 event_closed`, `409 event_full` (200), `429 too_many_attempts` (IP başına saatte 60 geçersiz kod).

#### `DELETE /events/:id/guests/:guestId` → `200 { "event": Event }` · `404 event_not_found` · `403 not_owner` · `404 guest_not_found`

#### `POST /events/:id/dispute` → `200 { "event": Event }`
Kapanmış etkinlikte `attended: false` olan davetli, kapanıştan sonra 7 gün içinde bir kez itiraz eder; sahibe `event_dispute`.
- Hatalar: `404`, `403 not_invited`, `409 event_not_closed`, `409 already_disputed`, `409 not_disputable`.

#### `POST /events/:id/dispute/:userId` `{ "accept": boolean }` → `200 { "event": Event }`
Sahip sonuçlandırır; kabulde `attended: true` (puan düzelir). Kişiye `event_dispute_result`.
- Hatalar: `404`, `403 not_owner`, `400 invalid_accept`, `409 no_dispute`.

#### `DELETE /events/:id`
Yalnızca sahip. → `200 { "ok": true }`. Etkinlik kapanmamışsa her davetliye `event_cancelled`
bildirimi (başlıkla). Yorumlar, tepkiler, davetler de silinir. Aylık hak geri gelmez.
- Hatalar: `404 event_not_found`, `403 not_owner`.

#### `PUT /events/:id/image` `{ "data": "<base64 JPEG>" }`
Yalnızca sahip. Etkinlik görseli (kapak): en çok 400 KB JPEG (isteğe bağlı `data:image/jpeg;base64,`
öneki). Saatte en çok 30 yükleme. → `200 { "event": Event }` (yeni `image_url`; her yüklemede `?v=` değişir).
- Hatalar: `400 invalid_image`, `404 event_not_found`, `403 not_owner`, `429 too_many_attempts`.

#### `DELETE /events/:id/image` → `200 { "event": Event }` (`image_url: null`) · `404 event_not_found` · `403 not_owner`

#### `GET /events/:id/image` (oturum gerekir)
Etkinliği görebilen herkes (sahip ve davetliler) → `200 image/jpeg`, `Cache-Control: private, max-age=86400`.
Diğerlerine `404 event_not_found`; görsel yoksa `404 image_not_found`.

#### `POST /events/:id/rsvp`
Gövde: `{ "rsvp": "going" | "notGoing", "excuse"?: string | null }`
- `excuse` kırpılır, en çok 200 karakter; yalnızca `notGoing` ile ve boş değilse saklanır
  (aksi hâlde silinir). `going` dışına geçince `attended` null olur.
- Yanıt değiştiyse sahibe `event_rsvp` bildirimi (aynı yanıtı tekrar vermek bildirim üretmez).
- → `200 { "event": Event }`
- Hatalar (bu sırayla): `404 event_not_found` (etkinliği göremeyen, yani sahibi ya da davetlisi olmayan herkes), `403 not_invited` (yalnız sahip; kendi etkinliğine davetli değildir),
  `409 event_closed`, `409 rsvp_locked` (parolalı etkinlik başladı), `400 invalid_rsvp`, `400 invalid_excuse` (metin değil), `400 excuse_too_long`.

#### `POST /events/:id/attendance`
Gövde: `{ "user_id": "uuid", "attended": true | false | null }` (null = işareti kaldır; alan zorunlu)
- → `200 { "event": Event }`
- Hatalar (bu sırayla): `404 event_not_found`, `403 not_owner`, `409 event_closed`,
  `409 not_started` (`starts_at > şimdi`), `400 invalid_attended`, `400 invalid_invitee`
  (`user_id` bu etkinliğin davetlisi değil), `409 not_going` (davetli `going` dememiş).

#### `POST /events/:id/parola`
Davetli, etkinlik başladıktan sonra parolayı girer. Gövde: `{ "parola": string }` (kırpılır).
- Doğruysa davet satırına giriş anı yazılır (`parola_ok: true`), `attended: true` olur; davetli
  `going` dememişse yanıtı `going` olur (mazeret silinir) ve sahibe `event_rsvp` bildirimi gider.
  Zaten girdiyse yine `200`. → `200 { "event": Event }`
- Hatalar (bu sırayla): `404 event_not_found` (sahibi ya da davetlisi olmayan), `403 not_invited` (yalnız sahip), `409 no_parola`,
  `409 event_closed`, `409 not_started`, `409 parola_closed` (süre doldu), `400 invalid_parola` (metin değil ya da boş),
  `429 too_many_attempts` (+`retryAfterMs`; davetli başına 5 hatadan sonra bekleme 30 sn'den başlayıp
  ikiye katlanır, en çok 15 dk), `403 wrong_parola`.

#### `POST /events/:id/ring/:userId` → `200 { "event": Event }`
Gecikenin zilini çaldırır: `going` deyip henüz geldi/gelmedi işaretlenmemiş davetliye `event_ring` bildirimi. Sahip ya da `going` diyen
(parolalı etkinlikte parolayı girmiş) davetli çalar. Başlangıçtan sonraki 2 saat; kişi başına etkinlikte en çok 3 kez, 5 dakika arayla (kim çalarsa çalsın).
- Hatalar (bu sırayla): `404 event_not_found`, `409 event_closed`, `409 not_started`, `409 ring_closed`, `403 cannot_ring`, `400 invalid_invitee`,
  `409 not_going`, `409 not_late`, `409 ring_limit`, `429 ring_too_soon` (+`retryAfterMs`).

#### `PUT /events/:id/capsule` `{ "data": "<base64 JPEG>" }` → `200 { "event": Event }`
Fotoğraf kapsülü: kapanıştan sonra 7 gün içinde her katılan bir fotoğraf bırakır (yenisi eskisinin yerine geçer); en çok 250 KB, etkinlikte en çok 30.
Kapsül etkinlikten bir yıl sonra aynı gün ve saatte (Türkiye) açılır; o zamana kadar bırakan dahil kimse göremez.
- Hatalar: `404 event_not_found`, `409 event_not_closed`, `403 not_participant`, `409 capsule_closed`, `400 invalid_image`, `429 too_many_attempts`, `409 capsule_full`.

#### `DELETE /events/:id/capsule` → `200 { "event": Event }` (kendi fotoğrafını geri alır; yoksa da 200)
#### `GET /events/:id/capsule` → `200 { "photos": [{ "id", "by": PersonSummary, "url", "can_delete" }] }` · `403 not_participant` · `409 capsule_sealed`
#### `GET /events/:id/capsule/:photoId` → `200 image/jpeg` (oturum gerekir) · aynı hatalar · `404 image_not_found`
#### `DELETE /events/:id/capsule/:photoId` → `200 { "event": Event }` (açıldıktan sonra; bırakan ya da sahip)
Açılış bildirimi (`event_capsule`) ayrı saatlik işte (buçukta, çalışma başına en çok 5 kapsül) yazılır. Etkinlik silinirse kapsülü de silinir.

#### `POST /events/:id/close`
Yoklamayı bitirir: işaretsiz `going` → `attended: true` (parolalı etkinlikte parolayı girmemişse `false`); `closed_at = şimdi`. Kapanışta geldi sayılan
her davetliye `event_closed` bildirimi. → `200 { "event": Event }`
- Hatalar: `404 event_not_found`, `403 not_owner`, `409 event_closed`, `409 not_started`.

#### `POST /events/:id/comments`
Gövde: `{ "text": string }` (kırpılır, 1–500 karakter). → `201 { "event": Event }`.
Sahip ve diğer katılanlara (yazan hariç) `event_comment` bildirimi.
- Hatalar (bu sırayla): `404 event_not_found`, `409 event_not_closed`, `403 not_participant`,
  `400 empty_comment`, `400 comment_too_long`, `429 too_many_attempts` (saatte 60 yorum).

#### `DELETE /events/:id/comments/:commentId`
Yorumu yazan ya da etkinlik sahibi. Yorumun tepkileri de silinir. → `200 { "event": Event }`
- Hatalar: `404 event_not_found`, `404 comment_not_found`, `403 cannot_delete_comment`.

#### `POST /events/:id/reactions`
Gövde: `{ "kind": "heart" | "like" | "eyes", "comment_id"?: "uuid" | null }` — tepki tek seferliktir (Fambo, 19 Ara 2026):
her kişi etkinliğe ve her yoruma bir kez tepki bırakır; değiştirme ya da geri alma yoktur, ikinci istek
`409 already_reacted` döner. → `200 { "event": Event }`
- Etkinlik tepkilerinde `users` (tepki verenler) yalnızca etkinlik sahibine dolu gelir; yorum tepkilerinde hep boş.
- Başkası etkinliğe tepki verince sahibine `event_reaction` bildirimi gider; `/me/notifications`
  bunu `reaction` ve hazır `text` ile döner (ör. "Ayşe kalp bıraktı ❤️", "beğendi 👍", "göz attı 👀").
- `comment_id` yok/null → etkinliğe: `403 not_participant` (destekçi değil).
- `comment_id` var → yoruma: `409 event_not_closed`, `403 not_participant` (katılan değil),
  `404 comment_not_found`.
- Ortak: `404 event_not_found`, `400 invalid_reaction`, `409 already_reacted` (önceden tepki bırakılmış).

### 7.4 Tekrarlayan etkinlik (seri)
- Sonraki tekrar, önceki kapatılınca hemen; kapatılmazsa saati geçtikten sonra saatlik işte (`scheduled`, çalışma başına en çok 5 seri) kurulur.
- Aynı gün ve saat (Türkiye). Aylıkta gün o ayda yoksa ayın son günü; asıl gün saklanır (31 → 28 → 31). Geçmişte kalan tekrarlar atlanır.
- Başlık, sebep, yer, detay, notlar, kart, parola ve davetliler (engel olanlar hariç) kopyalanır; yanıtlar `pending`, davetlilere `event_invite`.
  Davet kodu, kapak görseli ve misafirler kopyalanmaz. Aylık haktan düşmez.
- Tek tekrarı silmek seriyi durdurmaz: sonraki, silinenin saati geçince kurulur.
- Sahip Premium değilse yeni tekrar kurulmaz (seri `active` kalır); Premium dönünce en geç birkaç saat içinde sürer.

## 8. Saatlik sınırlar (kişi başına, sabit pencere)

| İşlem | Sınır | Hata |
|---|---|---|
| Hesap açma (IP başına) | 10 / saat | `429 too_many_attempts` |
| Kullanıcı arama | 300 / saat | `429 too_many_attempts` |
| Takip isteği | 100 / saat | `429 too_many_attempts` |
| Aynı kişiye takip isteği | 3 / 24 saat | `429 too_many_attempts` |
| Etkinlik oluşturma | 30 / saat | `429 too_many_attempts` |
| Yorum | 60 / saat | `429 too_many_attempts` |
| Profil fotoğrafı yükleme | 30 / saat | `429 too_many_attempts` |
| Kapsül fotoğrafı yükleme | 30 / saat | `429 too_many_attempts` |
| Etkinlik düzenleme | 60 / saat | `429 too_many_attempts` |
| Bağlantıdan misafir yanıtı (IP başına) | 60 / saat | sayfada uyarı |
| Geçersiz davet kodu (IP başına) | 60 / saat | `429 too_many_attempts` |
| Şikâyet | 20 / gün | `429 too_many_attempts` |
| Hata raporu (IP başına) | 60 / saat | `429 too_many_attempts` |

## 9. Henüz yok

- Mağaza ödemesinin `entitlements` tablosuna yazılması (şimdilik yalnızca test hesapları ve elle
  eklenen satırlar).
- Yardımcı etkinlik sorumlusu (5.3): alan var, hep null.

## 10. Hata raporu (`POST /hata`)

Uygulama çöktüğünde ya da yakalanmamış hata olduğunda gönderir (`src/lib/hata-raporu.ts`).
`Authorization` isteğe bağlı: geçerli anahtar varsa rapor kullanıcıya bağlanır, yoksa anonimdir.

```json
{ "kind": "fatal" | "error", "message": "…", "stack": "…", "screen": "/etkinlik/…",
  "app_version": "0.20.0", "platform": "android", "os_version": "14" }
```

- `message` zorunlu (boşsa `400 invalid_report`); 500 karaktere, `stack` 4000 karaktere kırpılır.
  `kind` yoksa `error`; başka değer `400 invalid_report`. `platform` yalnızca android/ios/web.
- Gövde en çok 16 KB: büyükse `413 payload_too_large`. IP başına 60 / saat (`429`).
- Başarıda `204` (gövde yok). Kayıtlar D1 `hata_kayitlari` tablosunda (göç 0009).

## 11. Geri bildirim (`POST /geri-bildirim`)

Uygulamadaki "Bize ulaşın" ekranı gönderir (`src/lib/iletisim.ts`). Oturum zorunlu (yoksa `401`).

```json
{ "konu": "hata" | "eksik" | "fikir" | "diger", "mesaj": "…", "ek": "<JPEG base64, isteğe bağlı>",
  "app_version": "0.22.0", "platform": "android", "os_version": "14" }
```

- `mesaj` kırpıldıktan sonra 10–1000 karakter; `konu` listede olmalı (yoksa `400 invalid_feedback`).
- `ek`: tek ekran görüntüsü, JPEG, en çok 400 KB (değilse `400 invalid_image`). Gövde büyükse `413 payload_too_large`.
  Ek ayrı tabloda (`geri_bildirim_ekleri`) saklanır; herkese açık adresi yoktur.
- Kullanıcı başına günde 20 (`429`). Başarıda `201` ve `{ "id": "…", "konu": "hata", "ek": true }`.
  Kayıtlar D1 `geri_bildirimler` tablosunda (göç 0011).

## 12. Açık sayfalar (HTML, oturumsuz, JS'siz)

- `GET /d/:code` davet sayfası; `POST /d/:code` form (`name` 1–60, `rsvp` going|notGoing) → `303` aynı sayfaya. Yanıtlayan
  `kg_misafir` çereziyle tanınır (HttpOnly, Secure, SameSite=Lax, Path=/d; D1'de yalnızca etkinliğe özel özeti), yanıtını
  değiştirebilir. Etkinlik başına en çok 200 misafir. Katılanların adı değil yalnızca sayısı görünür. Etkinlik kimliğiyle açılmaz.
- `GET /hesap-sil`, `POST /hesap-sil` (`username`, `password`, `onay=1`): hesabı siler; hesabın var olup olmadığını söylemez.
- `GET /.well-known/assetlinks.json`: Android uygulaması `/d/` bağlantılarını açar.
- Formlar yalnızca aynı kökenden kabul edilir (`Origin` / `Sec-Fetch-Site`). Göç: 0014.
