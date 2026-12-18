# Ekran 1-11 yerleşim planı (dil.md "Sakin Gece"; 360x800 dp, x=24..336)
Not: 1-5 ve 10-11 menüsüz (içerik 88-790, site k.site(336,784,'end')). 6-9 alt menülü (içerik 88-724, k.nav, site k.site(336,718,'end')). Kaydırma yok.

## 1 Karşılama (auth/index: kapı görseli + Giriş/Kayıt sekmesi + hızlı giriş)
- 104-128 k.logo ortada (x=180-h*4.15/2, h=24).
- 152-312 kapı/zil görseli: sarı hale içinde k.I('bell') 64 + ince kapı çerçevesi (raised r20, 120x160 ortada). Tek dekor.
- 344-384 başlık Anton 30 ortada: "Tek tek arama," / 384-412 "kim geliyo gör!" (sarı, tek sarı yazı).
- 432-472 segment 2 parça: "Giriş yap" (seçili) | "Kayıt ol".
- 488-540 alan "Kullanıcı adı"; 552-604 alan "Şifre" (göz ikonu sağda).
- 612-632 sağa yaslı bağlantı "Şifremi unuttum" (sarı InterS 13, dokunma 48).
- 648-696 ikincil yarım düğmeler "Google ile" | "Telefonla" (148x48).
- 712-768 SARI: "Giriş yap".
- 784 sağ: kimgeliyo.com (koşul onayı yazısı Kayıt ekranında, 13).

## 2 Giriş (auth/giris)
- 100-128 geri oku + logo (x=64).
- 168-204 başlık "Giriş yap"; 212-232 muted "Tekrar hoş geldin."
- 272-324 alan "Kullanıcı adı" (dolu: fambo); 336-388 alan "Şifre" (••••••, odaklı sarı çizgi).
- 400-420 sağda "Şifremi unuttum".
- 464-484 "veya" çizgili ayırıcı; 500-548 ikincil tam: Google logosu + "Google ile giriş yap".
- 572-620 ikincil tam: telefon ikonu + "Telefonla giriş".
- 712-768 SARI "Giriş yap". 680-700 ortada küçük: "Hesabın yok mu? Kayıt ol" (Kayıt ol krem InterS).
- 784 kimgeliyo.com sağ alt.

## 3 Kayıt (auth/kayit) — 6 bilgi tek ekranda: alan yüksekliği 48 (istisna)
- 100-128 geri + logo. 160-196 başlık "Hesap oluştur"; 204-224 muted "Profilini oluştur, hemen başla."
- 248-304 satır: avatar 56 (kamera ikonu, "Fotoğraf" altında 11 faint) + yanında alan "Adın ve soyadın" (240x48).
- 320-368 alan "Kullanıcı adı" (yer tutucu ornek_ad, sağda yeşil tik "uygun").
- 384-432 iki yarım alan: "Şifre" | "Şifre (tekrar)".
- 448-496 alan "Doğum tarihi" (takvim ikonu; sağda burç çipi "Yay ♐" faint) — isteğe bağlı.
- 520-568 ikincil tam "Google ile kayıt ol" (48 yükseklik).
- 584-604 muted 13 ortada: "Kayıt olarak Kullanım Koşulları'nı kabul edersin."
- 712-768 SARI "Kayıt ol". 784 kimgeliyo.com.

## 4 Telefonla giriş (auth/telefon) — özellik henüz kapalı
- 100-128 geri + logo. 200-264 sarı yumuşak daire içinde k.I('smartphone') 32 ortada.
- 296-332 başlık "Telefonla giriş" ortada; 344-384 muted 2 satır: "Numarana 6 haneli bir doğrulama kodu göndereceğiz."
- 424-476 alan: sol çip "TR +90" (raised 72x52) + numara "5xx xxx xx xx".
- 488-508 faint 13: "Numaran profilinde görünmez, sadece giriş için kullanılır."
- 540-572 bilgi çipi (warning metin, surface): "Yakında açılıyor, şimdilik kullanıcı adıyla gir."
- Kapalıyken: alan ve "Kod gönder" pasif (raised, faint metin, 312x48, 652-700); 712-768 SARI "Kullanıcı adıyla gir". Açılınca sarı = "Kod gönder". 784 site.

## 5 Şifremi unuttum (auth/sifremi-unuttum)
- 100-128 geri + logo. 168-204 başlık "Şifremi unuttum"; 212-232 muted "Kurtarma kodunla yeni şifre belirle."
- 264-280 küçük adım şeridi: 4 nokta değil, tek satır faint "Kurtarma kodu kayıtta verildi".
- 296-348 "Kullanıcı adı"; 360-412 "Kurtarma kodu" (KG-XXXX-XXXX, mono görünüm).
- 424-476 "Yeni şifre"; 488-540 "Yeni şifre (tekrar)".
- 556-576 hata yeri (danger 13, örnek boş).
- 712-768 SARI "Şifreyi sıfırla". 680-700 bağlantı "Giriş ekranına dön". 784 site.

## 6 Ana sayfa (tabs/index: Merhaba + odak kartı + Sıradaki)
- 88-136 üst bar: logo sol; sağda zil değil "bildirim" ikonu (x=296, 1 sarı nokta).
- 152-176 muted 15 "Merhaba Fambo,"; 184-220 Anton 30 "Yarın kahve var."
- 240-448 ODAK KARTI (raised, sol sarı şerit): k.badge('kahve',56) sol üst; "EN YAKIN BULUŞMA" faint 13; vurgu 17 "Sabah kahvesi"; muted "Cmt 19 Ara · 10:30 · Moda Sahili"; geri sayım satırı Anton 22 "13 sa 00 dk"; avatar yığını A Z M +1 ve "3 kişi geliyor".
- 464-488 bölüm satırı "Sıradaki" + sağda "Tümü (3)" sarı bağlantı.
- 496-624 kart içinde 2 satır (64'er): halı saha (Paz 20 Ara 20:00 · Kadıköy Spor, çip "Geliyorsun" success); doğum günü (Sal 22 Ara 20:00 · Cihangir, çip "Yanıt bekliyor" warning).
- 652-708 SARI "Geliyorum" (odak kartının yanıtı; yanında ikincil yok — reddetme odak kartında küçük "Gelemem" bağlantısı 424-440).
- 718 site, 732-800 k.nav('home').

## 7 Etkinlikler (tabs/etkinlikler: Sıradaki/Davetler/Geçmiş)
- 88-136 logo + sağda bildirim ikonu (x=296).
- 152-188 başlık "Etkinlikler".
- 208-248 segment 3: "Sıradaki 4" (seçili) | "Davetler 1" | "Geçmiş 7".
- 272-536 kart, 4 satır (64): kahve (Cmt 19 Ara 10:30 · Moda, "Geliyorsun"), halı saha (Paz 20 Ara 20:00, "Sen düzenliyorsun" sarı soft çip), doğum günü (Sal 22 Ara, "Yanıt bekliyor"), akşam yemeği (Per 24 Ara 20:30 · Karaköy, "Yanıt bekliyor" warning; şeritteki davet bu).
- 560-640 davet şeridi (surface r20): Ayşe avatarı + "Ayşe seni akşam yemeğine çağırdı" + iki küçük çip "Katılıyorum" (krem çizgili) | "Katılamıyorum" (36 görsel, dokunma 48).
- SARI düğme yok (merkez zil yeni etkinlik). 718 site, k.nav('events').

## 8 Arkadaşlar (FriendsScreen)
- 88-136 logo + sağda "kişi ekle" ikonu.
- 152-188 başlık "Arkadaşlar".
- 208-260 arama alanı "Kullanıcı adıyla ara" (ikon sol); altında 268-284 faint "Kişiler yalnızca kullanıcı adıyla bulunur."
- 300-340 segment 3: "Takip 4" (seçili) | "Takipçi 4" | "İstek 1" (sarı nokta).
- 352-616 kart, 4 satır: Ayşe (@ayse, "Takip ediyorsun"), Zeynep (@zeynep), Mert (@mert), Can (@can); sağda chevron.
- 652-708 SARI "Arkadaşını davet et" (WhatsApp/Telegram/Kopyala alttan açılır sayfa, çizilmez).
- 718 site, k.nav('friends').

## 9 Profil (tabs/profil)
- 88-136 logo + sağda ayarlar ikonu (x=296) ve paylaş (x=248).
- 152-224 satır: avatar 72 (F, sarı Premium halkası) + yanında vurgu 17 "Fambo", muted "@fambo", sarı soft çip "Premium" + burç çipi "Yay".
- 240-260 muted 15 hakkında tek satır (maxW 312): "Halı saha ve kahve sever, Kadıköy."
- 284-356 sayılar kartı, 3 sütun Anton 22 + kucuk: "7 etkinlik" | "4 takipçi" | "4 takip".
- 380-508 SOSYAL PUAN kartı (odak): Anton 40 "122" + muted "Gelme oranı %83" + ince ilerleme çubuğu (sarı, %83) + altında 3 rozet ikonu 32 (rozet ikonu, k.badge değil) + sağda "Detay ›".
- 532-620 "Geçmiş" son 1 etkinlik satırı (64) + "Tümü (7) ›".
- 652-700 ikincil tam (çizgili, 48) "Profili düzenle" — sarı yok. (Gizlilik Ayarlar'da.) 718 site, k.nav('profile').

## 10 Etkinlik oluştur (yeni-etkinlik) — 3 adım tek ekranda
- 100-128 kapat (X) sol + logo ortada değil x=64; sağda faint "Premium · sınırsız".
- 160-196 başlık "Yeni buluşma"; 204-220 faint "3 adımdan 2'si tamam" + 3 parçalı ince çubuk.
- 240-260 "Ne için buluşuyoruz?" InterS 15; 268-332 yatay 5 badge (56): halı saha (seçili sarı halka), kahve, doğum günü, akşam yemeği, "Tümü" (çıkan sayfa).
- 352-372 "Ne zaman?"; 380-420 çipler: "Bugün" | "Yarın" | "Paz 20 Ara" (seçili) | takvim ikonu; 428-476 iki yarım alan (48): "Saat 20:00" | "Konum: Kadıköy Spor".
- 492-512 "Kimler gelsin?"; 520-568 avatar yığını A Z M C + "4 kişi" + sağda "+ Kişi bul".
- 584-632 tek satır alan "Başlık (isteğe bağlı) · Örn. Pazar halı saha"; 640-664 bağlantı "Detay, notlar, davet kartı ›" (isteğe bağlı kısım tek satır).
- 712-768 SARI "Kimler geliyor, gönder". 784 site.

## 11 Etkinliğin içi (etkinlik/[id]) — davetli görünümü, Zeynep'in doğum günü
- 100-128 geri + logo; sağda paylaş ikonu.
- 152-216 satır: k.badge('dogum-gunu',56) + Anton 30 "Zeynep'in doğum günü" (maxW 232, 2 satıra izin) ; 224-244 muted "Sal 22 Ara · 20:00 · Cihangir".
- 256-276 faint "Düzenleyen: Zeynep · Profili aç ›".
- 296-376 geri sayım kartı (surface): Anton 40 "3g 22sa" + kucuk "başlamasına" ; sağda "BU ETKİNLİĞİN PUANI +4".
- 392-416 "Kim geliyor?" + sağda "Tümü (5)".
- 424-552 kart, 2 satır özet: avatar yığını "Geliyor: Ayşe, Mert, Can" (success nokta) ; "Yanıt bekleyen: Sen ve 1 kişi" (warning).
- 568-608 tek satır: "Detay: Pasta bizden, sen sadece gel." (muted, maxW 312) ; 616-640 alt bağlantılar satırı: "Yorumlar 2 ›" | "Davet kartı ›".
- 712-768 yan yana: ikincil yarım "Katılamıyorum" 148x56 (sol) | SARI yarım "Katılıyorum" 148x56 (sağ, başparmak). 784 site.
- Not: yanıt verilince sarı düğme yerine success çip "Yanıtın: Katılıyorum · Değiştir"; düzenleyen görünümünde sarı = "Yoklamayı bitir".

## Denetim (ajan 2):
- 1: Google/Telefon düğmeleri 36→48 dp, alanlar yukarı alındı; 11 dp koşul yazısı kaldırıldı (13 dp altı yasak, onay Kayıt'ta).
- 3: Google ile kayıt 40→48 dp.
- 4: Kapalı özellikte sarı "Kod gönder" yanıltıcıydı; sarı = "Kullanıcı adıyla gir", Kod gönder pasif.
- 7: Sıradaki sayısı 3→4 (4 satır var); akşam yemeği hem "Geliyorsun" hem bekleyen davetti → "Yanıt bekliyor"; davet çipleri dokunma 48.
- 8: 20 dp "Takip istekleri" satırı (48 altı, sarıya bitişik) kaldırıldı → segmentte "İstek 1".
- 9: 8 blok → 5 (rozetler puan kartına, gizlilik satırı Ayarlar'a); Profili düzenle 36→48; rozet ikonu k.badge değil.
- 10: Fambo Premium iken "4 hakkın kaldı" çelişkisi → "Premium · sınırsız"; Saat/Konum alanı 40→48.
- 11: Halı sahayı Fambo düzenliyor (7) ama burada Mert yazıyordu → davetli örneği Zeynep'in doğum günü; "Bakıyorum" yanıt değil (yorum tepkisi) kaldırıldı; Katılamıyorum 40 dp → iki yarım 56 dp yan yana başparmak bölgesinde.
