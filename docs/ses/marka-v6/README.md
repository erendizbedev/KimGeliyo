# Marka ses seti v6 ve titreşim haritası

Fambo onayladı: 24 Aralık 2026. Ezgi: "kim, kim... geldi" (La La, sonra Mi = gelen kişi). Titreşimler v5 ile aynı.
Kaynak: VCSL piyano ve blokflüt kayıtları (CC0) ve Fambo'nun kendi sesi; sentez yok. `kim_geliyor` v5'ten aynen kaldı (`docs/ses/dogal-v5/uret.py.txt`).
Üretim: `uret.py.txt`, ardından `duzelt.py.txt`; uygulamaya 44,1 kHz tek kanal 16 bit alındı. Kod: `src/lib/dokunus.ts` (tek harita), `ses.ts`, `titresim.ts`.
Sesler bilerek kısık ve yumuşak (bildirim -18,5, diğerleri -19 ile -21 LUFS).

## Uygulama içi

| dokunus | Ses | Titreşim | Nerede |
|---|---|---|---|
| olustur | dugme_tok (tek vuruş) | orta | "+ Oluştur" ve boş ekranlardaki "Etkinlik oluştur" |
| sesAcildi | dugme_tok (tek vuruş) | hafif | Ayarlar: "Uygulama sesleri" açılınca |
| geliyorum | geliyorum (yukarı iki nota) | başarı | Geliyorum yanıtı (her ekran), doğru parola |
| gelemem | gelemem (aşağı iki nota) | orta | Gelemem yanıtı |
| oldu | oldu (ezginin tamamı) | başarı | Etkinlik oluştu (davet dahil tek ses), giriş, kayıt, şifre yenileme, Premium açıldı, etkinlik kapandı |
| olmadi | olmadi (iki boğuk vuruş) | hata | Sunucu işlemi yapamadı |
| hafif | yok | hafif | Geri, oklar, bölüm seçici, tarih/saat, davetli seçimi, tepki, paylaş, Bildirimler kapsülü |
| uyari | yok | orta | Silme sorusu ve sonucu, takibi bırakma, çıkış, hak doldu/Premium kilidi |
| eksik | yok | hata | Eksik ya da yanlış alan, yanlış parola/kod |
| tamam | yok | başarı | Bağlantı kopyalandı, profil kaydedildi, istek kabul, "Bize yaz" gönderildi |

Hiçbiri yok: dört ana sekme arası geçiş, yan menü, kart açma, kaydırma, telefonun kendi geri hareketi, oturum açıkken açılış.

## Bildirimler (Android kanalları)

| Bildirim | Kanal | Ses | Titreşim |
|---|---|---|---|
| Takip isteği, kabul, tepki (sunucudan) | sosyal-v3 | yeni_bildirim ("Kim? Kim!" + geliş notası) | kısa |
| 1 gün kala | hatirlatma-v6-1-gun | hatirlatma (yeni_bildirim ile aynı ses) | yok |
| 1 saat kala | hatirlatma-v6-1-saat | hatirlatma (yeni_bildirim ile aynı ses) | kısa |
| 10 dakika kala | hatirlatma-v6-yaklasti | hatirlatma (yeni_bildirim ile aynı ses) | kısa |
| Etkinlik başladı | etkinlik-basladi-v5 | kim_geliyor | çift |

Android kanal sesi sonradan değişmez: ses değişirse kanal kimliği de değişir, eskisi silinenler listesine girer.
Eski sürümün kurduğu hatırlatmalar güncellemeden sonraki ilk açılışta yeni kanala taşınır (`eskileriTasi`).

## Ayarlar
"Uygulama sesleri" (sunucuda) kapalıyken bütün uygulama içi sesler susar. "Titreşim" telefona özgüdür (`kimgeliyo.titresim`), varsayılan açık.

## Sunucu
Uygulama push anahtarıyla `channel: "sosyal-v3"` yollar; sunucu her telefona kaydettiği kanalla gönderir (sunucuda değişiklik gerekmez).
Firebase kurulmadığı için telefona sunucudan bildirim bugün gelmez; yeni bildirim sesi hatırlatmalarda duyulur.
