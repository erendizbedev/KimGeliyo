# docs/ — Proje belgeleri dizini

Kim Geliyo! projesinin belgeleri, tasarım önizlemeleri, ses ve reklam kaynakları.
Kaynak: Claude projesindeki proje dosyaları (10 Aralık 2026 itibarıyla).

> Bu depo herkese açık. İmza anahtarı (keystore), anahtar şifreleri ve kişisel veriler burada yer almaz.
> APK dosyaları depoya konmaz; sürümler GitHub Releases ve web sitesindeki indirme bağlantısıyla dağıtılır.

## Belgeler

| Dosya | İçerik |
|-------|--------|
| [DURUM.md](DURUM.md) | Projenin son durumu, PR'lar, APK, kararı bekleyen konular |
| [URUN.md](URUN.md) | Ürün tanımı: amaç, misyon, akış |
| [YOL-HARITASI.md](YOL-HARITASI.md) | Gelecek işler |
| [notlar/sonraki-guncelleme.md](notlar/sonraki-guncelleme.md) | Sonraki güncelleme notları (her güncelleme öncesi okunur) |

## Tasarım (`tasarim/`)

Her klasör bir tasarım turu. PNG önizleme; HTML dosyaları tarayıcıda açılan kaynak, `gen.py` görsel üreten betik.

| Klasör | Konu |
|--------|------|
| `logo/` | Logo (yatay, sembol, saydam, tek renk) PNG + SVG; `expo/` uygulama ikonları |
| `giris-v1/` | Giriş ekranı ilk 3 seçenek (A yumruk, B buluşma, C geliyorum). Reddedildi |
| `giris-v2/` | Giriş ekranı 3 yön (Kesik, Aralık kapı, Tak Tak). Seçilen: Yön 2 "Aralık kapı" |
| `onaylanan/` | Onaylanan giriş ekranı (Yön 2) |
| `giris-v3/` | Giriş ve kayıt formu (Google/Apple düğmeleri, sarı çerçeve, şifre göz simgesi) |
| `butonlar/` | Giriş düğmesi seçenekleri ve telefonla giriş ekranı |
| `uygulama/` | Karşılama ve telefonla giriş ekranlarının uygulamadaki hali |
| `cekmece-v1/` | Çekmece menü, KimGeliyo?, Sosyal Puan, S.s.s ekranları |
| `kimgeliyo-modul-v1/` | Etkinlik oluşturma: form, sebep, kişi, tarih, konum, detay, yanıt |
| `sosyal-puan-v1/` | Sosyal puan, listeler, kişi profili ve geçmişi, rozetler |
| `takip-gizlilik-v1/` | Takip, açık / gizli profil, biyografi |
| `ust-cubuk-v1/` | Sabit üst çubuk ve geri düğmesi |
| `burc-v1/` | Doğum tarihi ve burç rozeti |
| `kucultme-v1/` | Arayüz ölçeği küçültme (önce / sonra) |
| `premium-v1/` | Premium sayfası |
| `buton-v2/` | Ana ekran "+ Kim Geliyo?" düğmesi 4 seçenek. Seçilen: 2 "Kapı zili" |
| `web-v1/`, `web-v2/`, `web-video-v1/` | Tanıtım web sitesi ekran görüntüleri |
| `tema-yumusak-gece/` | Renk teması "Yumuşak gece" (seçilen), paletler ve kontrast oranları |
| `yazi-bricolage/` | Yazı tipi: Bricolage Grotesque başlık + Inter metin, 6 adımlı yazı ölçeği (seçilen) |
| `rozet-madalyon/` | Rozetler "Renkli madalyon" (seçilen) |

## Ses (`ses/`)

Sesler sentezle üretildi (lisans gerektiren kayıt yok); üretici betikler `gen.py`.

| Klasör | İçerik |
|--------|--------|
| `zil-v1/` | Kapı zili 5 seçenek |
| `zil-v2/` | Kapı zili 2 seçenek (lüks) |
| `zil-final/` | Seçilen kapı zili (`kapi-zili.mp3`, uygulamada `assets/` içinde) |

## Reklam (`reklam/`)

| Klasör | İçerik |
|--------|--------|
| `reklam-gorselleri/` | Dikey reklam görselleri (1080x1920) |
| `uygulama-ekranlari/` | Reklam için uygulama ekranları (1080x1920) |
| `logo/` | Reklamda kullanılan logo dosyaları |
| `video/` | 15 saniyelik dikey reklam videosu (1080x1920) |

## Test ekranları (`test-ekranlari/`)

Emülatörde (Android) yapılan APK testlerinin ekran görüntüleri ve `sonuc.txt` sonuç dosyaları: `v0.2-ekranlar/`, `v0.3-test-ekranlar/`, `v0.4-test-ekranlar/`.

## Yazı tipleri

Tasarım klasörlerindeki yazı tipleri (Anton, Archivo Black, Unbounded, Inter) SIL Open Font License ile dağıtılır.
