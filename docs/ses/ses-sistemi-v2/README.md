# KimGeliyo? Ses Sistemi v2

v1 (`../ses-sistemi/`) reddedildi: cam/marimba/pad/zil sentezi, kayan notalar, kalitesiz. v2 sıfırdan, yalnızca beğenilen iki sesin ailesinden kuruldu. Uygulamaya kablolama yapılmadı, mevcut hiçbir dosya değişmedi, v1 klasörü duruyor.

## 1. Ses kimliği

Referans iki sesin çözümlemesi (ölçüldü):

| | kim_kim_2.wav | tik-tik.wav |
|---|---|---|
| Tını | insan "kim" hecesi (espeak-ng + MBROLA tr2 kadın sesi, WORLD ile formant x1,30), ince kuş civiltisi, kısa yankı | alçak ahşap tık: sinüs + 2,3x inharmonik kısmi (%15), 3,5 kHz alçak geçirgen |
| Perde | D5 ≈ 585 Hz, G5 ≈ 780-800 Hz; sesli bölüm başında ~330→600 Hz kayma, sonda soru kıvrımı (828 Hz'e) | 620 Hz ve 540 Hz (≈ D#5, ≈ C#5-ε) |
| Zarf | "k" patlaması 45 ms, sesli bölüm 150 ms, 6 Hz hafif vibrato | atak 1,5 ms, söküm τ = 18 ms, 90 ms |
| Süre | 0,92 s | 0,55 s (iki tık, 0,24 s arayla) |
| Seviye | -17,4 LUFS, tepe -6,0 dBFS, M maks -14,5 | -33,1 LUFS, tepe -14,0 dBFS |
| Karakter | sakin, çocuksu-dost, kısık | yumuşak, alçak, pencere tıklaması |

v2'nin tek değişikliği: **perde sabit**. Kayma, vibrato, soru kıvrımı ve kuş civiltisi (süpürme) yok; "notalar kayıyor" şikâyetinin kaynağı buydu.

### Ölçek

G majör pentatonik: **E4 G4 A4 B4 D5 E5 G5 A5 B5**. Referansın iki perdesi D5 (587,3 Hz) ve G5 (784,0 Hz) ölçeğin içinde; bu ikili "kim, kim?" dörtlüsü olarak motifin çekirdeği. Anlam: yukarı = olumlu/soru, aşağı = yumuşak olumsuz, aynı nota tekrarı = hatırlatma, G4 = ana perde, kapanış.

### Üretim (ayrıntı: `uret.py.txt`)

- **Sesli sesler**: referans tarifteki `Hece` (WORLD analizi) ve `sing` işlevleri doğrudan kullanılır (`assets/sounds/kim_kim_2.gen.py.txt` içinden); aynı hece, aynı formant (1,30), aynı filtre (160 Hz-8 kHz), aynı yankı (karışım 0,14, 0,5 s). Fark: f0 sabit nota (`vib=0`), kıvrım yok. Perde kaydırma ile notaya oturtma WORLD'de yapılır.
- **Tık sesleri**: tik-tik tarifindeki formül birebir; yalnızca perde ölçek notasına, söküm süresi (11-22 ms) ve uzunluk kısaltıldı. Aynı 3,5 kHz yumuşatma.
- **Aynı nota her yerde aynı Hz** (nota tablosundan tek kaynak), tutarlılık için.
- Seviye: bildirimler kim_kim_2 gibi -17,4 LUFS (ayrıca anlık M seviyesi imza sesi aşmasın diye -14,5'e sınırlı), marka -19,5 LUFS, mikro sesler tık-tik gibi tepe -14 dBFS.

## 2. Envanter (18 ses)

Ölçüm: ffmpeg `ebur128` (I = bütünleşik LUFS, M maks = en yüksek 400 ms anlık; mikro seslerde 1,2 s'ye sıfır doldurularak). Nota sapması: son dosyada ölçüm, cent (`*` = tık, ötekiler "kim"). Ham sayılar: `olcumler.csv`, `perde_olcumleri.csv`.

| ad | tetikleyici | süre | LUFS (I / M maks) | tepe dBTP | notalar (hedef, sapma cent) | dosya |
|---|---|---|---|---|---|---|
| davet_geldi | Biri seni etkinliğe davet etti | 1.16 s | -17.4 / -15.6 | -7.3 | D5 -4, G5 -3, A5 +3 | bildirim/davet_geldi.wav |
| yanit_geliyor | Davetli 'Geliyorum' dedi | 0.90 s | -17.4 / -14.7 | -6.4 | G5 -4, B5 +3 | bildirim/yanit_geliyor.wav |
| yanit_gelmiyor | Davetli 'Gelmiyorum' dedi | 1.04 s | -17.4 / -15.9 | -7.1 | D5 -4, B4 -2 | bildirim/yanit_gelmiyor.wav |
| hatirlat_1_gun | Etkinliğe 1 gün kaldı | 1.25 s | -17.4 / -15.8 | -6.3 | D5 -4, D5 -4 | bildirim/hatirlat_1_gun.wav |
| hatirlat_1_saat | Etkinliğe 1 saat kaldı | 1.19 s | -17.4 / -15.7 | -7.4 | G5 -3, G5 -2, G5 -2 | bildirim/hatirlat_1_saat.wav |
| hatirlat_yaklasti | Etkinlik başlamak üzere | 1.07 s | -17.4 / -15.8 | -6.8 | E5 -3, G5 -3, B5 +1 | bildirim/hatirlat_yaklasti.wav |
| etkinlik_kapandi | Etkinlik kapandı, puanlar işlendi | 1.62 s | -17.4 / -15.9 | -7.3 | D5 -5, B4 -5, G4 -2, D5* +2 | bildirim/etkinlik_kapandi.wav |
| yorum_geldi | Etkinliğine yorum yazıldı | 1.08 s | -20.5 / -14.5 | -7.2 | E5 -5, E5* -5, D5* -5 | bildirim/yorum_geldi.wav |
| acilis | Uygulama açılışı | 1.60 s | -19.5 / -14.7 | -6.4 | D5 -6, G5 -1, G5* +1, D5* +4 | marka/acilis.wav |
| giris_basarili | Giriş yapıldı | 1.30 s | -19.5 / -17.5 | -9.8 | G4 -5, D5 -6, G5 +0 | marka/giris_basarili.wav |
| isaret_geliyor | 'Geliyor' işaretlendi | 0.18 s | -34.4 / -31.9 | -14.0 | G5* +0, B5* -0 | uygulama-ici/isaret_geliyor.wav (+ .mp3) |
| isaret_gelmiyor | 'Gelmiyor' işaretlendi | 0.20 s | -33.6 / -32.0 | -14.0 | D5* -0, B4* +0 | uygulama-ici/isaret_gelmiyor.wav (+ .mp3) |
| tepki | Tepki (beğeni/kalp) verildi | 0.09 s | -34.9 / -34.9 | -14.0 | A5* +0 | uygulama-ici/tepki.wav (+ .mp3) |
| hata | Hata / uyarı | 0.23 s | -31.8 / -30.4 | -14.0 | G4* +0, E4* -0 | uygulama-ici/hata.wav (+ .mp3) |
| puan_artti | Sosyal puan arttı | 0.23 s | -31.8 / -30.2 | -14.0 | E5* -0, G5* -0, B5* -0 | uygulama-ici/puan_artti.wav (+ .mp3) |
| puan_dustu | Sosyal puan düştü | 0.23 s | -32.6 / -30.7 | -14.0 | G5* +0, D5* -0, B4* +0 | uygulama-ici/puan_dustu.wav (+ .mp3) |
| bulusma_olustu | Buluşma oluştu | 0.21 s | -33.4 / -31.9 | -14.0 | D5* -0, G5* -0 | uygulama-ici/bulusma_olustu.wav (+ .mp3) |
| davet_gitti | Davet gönderildi | 0.21 s | -33.3 / -31.8 | -14.0 | D5* -0, A5* +0 | uygulama-ici/davet_gitti.wav (+ .mp3) |

Notlar: `yorum_geldi` tek hece olduğu için bütünleşik seviyesi -20,5 LUFS (anlık tepe imza sesi ile eşit, -14,5). Bildirimler .wav (mono, 44,1 kHz, 16 bit); uygulama içi hem .wav hem .mp3 (192 kbps). "Etkinlik başladı" için mevcut `assets/sounds/kim_kim_2.wav` olduğu gibi kalır.

## 3. Doğrulama özeti

- **Perde**: 46 nota (24 "kim" hecesi, 22 tık); tümü ±10 cent içinde. En büyük sapma 6,3 cent (pyworld harvest; otokorelasyonla çapraz kontrol: "kim" hecelerinde en çok 4,0 cent). Harvest tüm hecelerde ~2-4 cent düşük okuyor (yöntem yanlılığı), otokorelasyon ~0. Tık perdeleri gerçek sinyalde tek tepe FFT'si ile (ters tık yok) ölçüldü; yalın tıklarda <0,1 cent, yankılı bildirim içinde ≤ 5 cent.
- **Perde kararlılığı**: sentezde f0 matematiksel olarak sabit. Son dosyada harvest p5-p95 aralığı çoğunlukla 4-12 cent; A5 hecelerinde (davet_geldi, 35 cent) önceki hecenin yankı kuyruğunun karışması yüzünden harvest dalgalanması var, kuru sentezde ±4 cent.
- **Temizlik**: ilk/son örnek tam 0 (18/18), kırpılma 0, tepe ≤ -6,3 dBFS (bildirim ve marka), 8 kHz üstü enerji toplamın en az 23 dB altında (çoğu 25-30 dB), uygulama içi 70 dB altı. Süre sınırları sağlandı (mikro 0,09-0,235 s, bildirim 0,90-1,62 s, marka 1,30-1,60 s). Spektrogramlar: `dogrulama/spektrogramlar.png` (referanslar ilk iki kare; v2'de yatay, kaymasız harmonikler).
- **Tüm ölçümler**: `ffmpeg -i x.wav -af ebur128=peak=true`.

## 4. v1'den fark

| | v1 | v2 |
|---|---|---|
| Tını | cam, marimba, zil, pad (sentetik) | insan "kim" hecesi + ahşap tık (referans ailesi) |
| Perde | kayma/glissando var | her nota sabit f0, ±10 cent içinde ölçüldü |
| Ses sayısı | 31 | 18 |
| Uygulama içi | zengin, çalgılı | yalnızca tık, 90-235 ms |
| Bildirim seviyesi | -16 LUFS | -17,4 LUFS (kim_kim_2 ile aynı) |

## 5. Dürüst eksikler

- **Hiçbir ses kulakla dinlenmedi.** Yalnızca ölçüm ve spektrogram. Tını, sevimlilik, "robotik" his kullanıcının kulağıyla doğrulanmalı.
- Kuş civiltisi bilerek kullanılmadı (süpürme olduğu için); imza sesin o parçası v2'de yok. İsterse sabit perdeli kısa bir "cik" eklenebilir.
- Uygulama içi seslerin birbirinden ayırt edilebilirliği (örn. `bulusma_olustu` D5→G5, `davet_gitti` D5→A5) kulakla sınanmadı.
- Alçak notalar (G4, E4) telefon hoparlöründe zayıf kalabilir; G4 "kim" ve `hata` için dinlenmeli.

## 6. Uygulamaya bağlama durumu

Dosyalar `assets/sounds/` altına kopyalandı (orijinaller dokunulmadı). Servis: `src/lib/ses.ts` (`sesCal`, `useSes`), katalog: `src/lib/ses-katalog.ts`. Uygulama içi sesler profildeki "Uygulama sesleri" anahtarıyla kapanır (varsayılan açık, kalıcı); sessiz modda çalmaz. Marka sesleri ve sistem bildirimleri bu anahtardan etkilenmez.

| ses | nerede tetikleniyor |
|---|---|
| isaret_geliyor | etkinlik/[id]: davetli "Geliyor" işaretlenince; mazeretli "Gelmiyor" onayında isaret_gelmiyor |
| isaret_gelmiyor | etkinlik/[id]: "Katılmıyor olarak işaretle" onayı |
| tepki | beğeni/kalp eklenirken (etkinlik ve yorum tepkileri); geri alınırken çalmaz |
| hata | etkinlik/[id] işlem hatası; yeni-etkinlik doğrulama ve kayıt hatası |
| puan_artti / puan_dustu | etkinlik/[id]: etkinlik kapatılınca (gelmeyen varsa düştü, yoksa arttı; katılan yoksa çalmaz) |
| bulusma_olustu, davet_gitti | yeni-etkinlik: kayıt başarılı olunca önce bulusma_olustu, 300 ms sonra davet_gitti (davetli seçildiyse) |
| tik-tik (tik_tik) | alt menü ortadaki "Kim Geliyo?" düğmesi (yeni buluşma) |
| acilis | oturum açıkken uygulama açılışı, (app) düzeni, süreç başına bir kez |
| giris_basarili | giriş yapılınca; aynı girişte acilis atlanır (iki marka sesi çakışmaz) |
| kapı zili (kapi-zili.mp3) | karşılama ekranı, aynen eski davranış |
| kim_kim_2, hatirlat_1_gun, hatirlat_1_saat, hatirlat_yaklasti | yerel bildirimler (event-reminders): başladı, 1 gün, 1 saat, 10 dk kala; her ses ayrı Android kanalı (`hatirlatma-v3-*`) |

Bağlanmayanlar:
- davet_geldi, yanit_geliyor, yanit_gelmiyor, yorum_geldi: tetikleyici olay sunucu/push gerektirir; uygulamada sunucu yok. Dosyalar hazır ve app.json'da kayıtlı.
- etkinlik_kapandi: kapanış elle, uygulama içinde yapılır; yerel zamanlı olay yok. Uygulama içinde yerine puan sesi çalar. Dosya hazır ve app.json'da kayıtlı.
- Geldi/Gelmedi işaretleri: v2'de ayrı ses yok; ses çalmaz.
- Kayıt olma, silme, kopyala, yorum gönder, limit dolu, premium kilidi, Premium açıldı, sayfa açılışı: v2'de karşılığı yok; ses eklenmedi.
- Kayıt olunca giriş sesi çalmaz (acilis çalar).
- Hiçbir ses cihazda dinlenmedi.
