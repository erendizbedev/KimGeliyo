# KimGeliyo? Ses Sistemi: earshot (v3)

Uygulama ve bildirim sesleri [earshot](https://github.com/Leonxlnx/earshot) (MIT lisansı) ile üretildi ve Doktor tarafından seçildi (13 Aralık 2026). "Kim, kim" bildirim sesi (kim_kim_2.wav) ve kapı zili (kapi-zili.mp3) aynen kaldı. Tepki dokunuşu sessizdir.

Seçilen dosyalar `assets/sounds/<ad>.wav` olarak durur. Örnek dosyalar ve tüm adaylar proje dosyalarında `ses/earshot-v1/` altındadır.

| ad | dosya |
|---|---|
| isaret_geliyor | assets/sounds/isaret_geliyor.wav |
| isaret_gelmiyor | assets/sounds/isaret_gelmiyor.wav |
| tepki | assets/sounds/tepki.wav |
| hata | assets/sounds/hata.wav |
| puan_artti | assets/sounds/puan_artti.wav |
| puan_dustu | assets/sounds/puan_dustu.wav |
| bulusma_olustu | assets/sounds/bulusma_olustu.wav |
| davet_gitti | assets/sounds/davet_gitti.wav |
| dokunma_genel | assets/sounds/dokunma_genel.wav |
| ayar_anahtari | assets/sounds/ayar_anahtari.wav |
| sekme_gecis | assets/sounds/sekme_gecis.wav |
| alt_menu_gecis | assets/sounds/alt_menu_gecis.wav |
| etkinlik_olustur | assets/sounds/etkinlik_olustur.wav |
| acilis | assets/sounds/acilis.wav |
| giris_basarili | assets/sounds/giris_basarili.wav |

## 14 Aralık 2026 ekleri
- `alt_menu_gecis.wav`: alt menüdeki dört ana sekme (Ana sayfa, Etkinlikler, Arkadaşlar, Profil) arası geçiş. earshot `type/mechanical` (mekanik tuş). İç sekmeler (`SegmentTabs`) `sekme_gecis` ile kalır.
- `etkinlik_olustur.wav`: etkinlik oluştur girişi. earshot `bell/desk` (resepsiyon zili), 1,3 sn, sonu yumuşatıldı.
- Kaynak: https://github.com/Leonxlnx/earshot, MIT lisansı (Copyright (c) 2026 Leon Lin). Sesler kodla üretildi; öğrenilmiş tasarımlar kamu malı (public domain) kayıtlardan.
