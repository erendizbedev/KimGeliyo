# Doğal ses seti v5 ve titreşim haritası

Fambo onayladı: 22 Aralık 2026. Önceki bütün sesler (açılış, kapı zili, resepsiyon zili, puan, earshot ve sentez "kim, kim") kalktı.
Kaynak: VCSL gerçek çalgı/ahşap kayıtları (CC0) ve Fambo'nun kendi sesi. Üretim `uret.py.txt`. Kod: `src/lib/dokunus.ts` (tek harita), `ses.ts`, `titresim.ts`.

## Uygulama içi

| dokunus | Ses | Titreşim | Nerede |
|---|---|---|---|
| olustur | 701 dugme_tok | orta | "+ Oluştur" ve boş ekranlardaki "Etkinlik oluştur" |
| sesAcildi | 701 dugme_tok | hafif | Ayarlar: "Uygulama sesleri" açılınca |
| geliyorum | 702 geliyorum | başarı | Geliyorum yanıtı (her ekran), doğru parola |
| gelemem | 703 gelemem | orta | Gelemem yanıtı |
| oldu | 704 oldu | başarı | Etkinlik oluştu (davet dahil tek ses), giriş, kayıt, şifre yenileme, Premium açıldı, etkinlik kapandı |
| olmadi | 705 olmadi | hata | Sunucu işlemi yapamadı |
| hafif | yok | hafif | Geri, oklar, bölüm seçici, tarih/saat, davetli seçimi, tepki, paylaş, Bildirimler kapsülü |
| uyari | yok | orta | Silme sorusu ve sonucu, takibi bırakma, çıkış, hak doldu/Premium kilidi |
| eksik | yok | hata | Eksik ya da yanlış alan, yanlış parola/kod |
| tamam | yok | başarı | Bağlantı kopyalandı, profil kaydedildi, istek kabul, "Bize yaz" gönderildi |

Hiçbiri yok: dört ana sekme arası geçiş, yan menü, kart açma, kaydırma, telefonun kendi geri hareketi, oturum açıkken açılış.

## Bildirimler (Android kanalları)

| Bildirim | Kanal | Ses | Titreşim |
|---|---|---|---|
| Takip isteği, kabul, tepki (sunucudan) | sosyal-v2 | 706 yeni_bildirim | kısa |
| 1 gün kala | hatirlatma-v5-1-gun | 707 hatirlatma | yok |
| 1 saat kala | hatirlatma-v5-1-saat | 707 hatirlatma | kısa |
| 10 dakika kala | hatirlatma-v5-yaklasti | 707 hatirlatma | kısa |
| Etkinlik başladı | etkinlik-basladi-v5 | 708 kim_geliyor | çift |

Android kanal sesi sonradan değişmez: ses değişirse kanal kimliği de değişir, eskisi silinenler listesine girer.
Eski sürümün kurduğu hatırlatmalar güncellemeden sonraki ilk açılışta yeni kanala taşınır (`eskileriTasi`).

## Ayarlar
"Uygulama sesleri" (sunucuda) kapalıyken bütün uygulama içi sesler susar. "Titreşim" telefona özgüdür (`kimgeliyo.titresim`), varsayılan açık.

## Sunucu (canlıya alınmadı, ayrı onay ister)
Uygulama push anahtarıyla `channel: "sosyal-v2"` yollar. Sunucu değişikliği (göç + `push.ts`) her telefona kendi kanalıyla gönderir; eski uygulama `sosyal-v1` ile sürer.
Sunucu güncellenmeden de uygulama çalışır: olmayan `sosyal-v1` yerine Firebase `defaultChannel` (sosyal-v2) kullanır; yalnızca uygulama açıkken gelen bildirim telefonun kendi sesiyle çalar.
