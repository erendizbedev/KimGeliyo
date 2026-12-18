# Tasarım dili: "Sakin Gece" (KimGeliyo? yeni-1)
Fikir: gece masası. Koyu zemin (k.C.bg), krem metin, tek bir sarı ışık: ekrandaki tek sarı düğme. Göz önce soruyu (başlık), sonra cevabı (sarı düğme) görür. Az öğe, geniş boşluk, hep aynı yerde duran parçalar.
Gerekçe: düşük kontrast farkı (krem/koyu, saf beyaz yok) gözü yormaz; düğme hep altta aynı yerde = kas hafızası, tek sarı = karar yorgunluğu yok. Her ekranda bir "sıradaki adım" kartı alışkanlık döngüsü kurar (işaret → eylem → küçük ödül: puan/kişi sayısı).

## Ölçüler (dp, 360x800)
- Boşluk birimi 8: 8/16/24/32/48. Kenar boşluğu yatay 24 (içerik x=24..336, en 312).
- Bloklar arası 24, blok içi 8-16. Bir ekranda en fazla 5 blok.
- Köşe yarıçapı: kart 20, düğme/alan 16, çip/segment 12, avatar tam yuvarlak.
## Üst bar (y=88..136)
- Sol: k.logo(24,100,22). Sağ: en fazla 2 ikon düğme (48x48 dokunma, ikon 22, k.C.muted), dokunma kutusu x=288 ve 240.
- kimgeliyo.com: k.site(336,y,'end') her ekranda sağ alt köşe; alt menülü ekranda y=718, menüsüz ekranda y=784. Menüsüz ekranda sol üstte geri oku (x=24) logodan önce, logo x=64.
## Yazı (en fazla 3 seviye/ekran)
- Başlık: Anton k.Y.baslik(30) krem; karşılama/sayı vurgusu dev(40). Satır yüksekliği 1.2.
- Gövde: Inter govde(15) krem, ikincil bilgi muted; vurgu(17) InterS kart başlığı.
- Küçük: Inter kucuk(13) faint/muted (tarih, yer, etiket). Bunun altına inme (site yazısı hariç 11).
## Düğmeler
- Birincil: ekranda TEK sarı düğme. Tam genişlik 312x56, r16, k.C.yellow, metin InterB 17 onAccent. Başparmak bölgesi: alt menülü ekranda y=652..708, menüsüz y=712..768. Sol ikon opsiyonel (20).
- İkincil: 312x48 (veya yarım 148x48), r16, dolgu yok, çizgi k.C.line 1.5, metin InterS 15 krem.
- Metin bağlantısı (dokunma alanı en az 48 yükseklik): InterS 15 k.C.yellow (sadece "Tümü", "Şifremi unuttum" gibi), sarı düğme varken ikinci sarı alan sayılmaz ama az kullan.
- Merkez zil (k.nav) dokunulmaz; alt menülü ekranda sarı düğme ziline yakın değil, üstünde 24 boşlukla.
## Kart
- k.C.surface, r20, iç boşluk 16-20, çizgi yok (gerekirse line 1). Öne çıkan "Odak kartı": raised + sol kenarda 4 dp sarı şerit. Ekranda en fazla 1 odak kartı.
## Liste satırı
- Yükseklik 64 (avatar/badge 40 + 12 boşluk + 2 satır: vurgu-15 InterS, alt kucuk muted). Sağda durum çipi veya chevron (faint). Satırlar arası 1dp line ayırıcı, kart içinde. Ekranda en fazla 4 satır; fazlası "Tümü (7)".
## Sekme/segment
- Görsel yükseklik 40 (dokunma 48, üst-alt 4 dp görünmez pay), r12, zemin surface; seçili parça raised + krem InterS 13, diğerleri muted. En fazla 3 parça. Sekme değişince sayfa değişmez, liste değişir (kaydırma yok).
## Avatar
- Çap 40 listede, 32 yığında (üst üste -10), 72 profilde. Harf InterS, bg raised, fg krem; Premium halkası sarı 2dp.
## Alan (form)
- 312x52, r16, surface, çizgi line 1; etiket alanın içinde üstte değil, yer tutucu muted 15. Odaklı alan çizgisi yellow. Formda en fazla 4 alan.
## Boş durum
- Ortada 64 ikon (faint) + 1 satır başlık vurgu(17) + 1 satır muted açıklama + birincil sarı düğme normal yerinde.
## Etkinlik ikonu
- k.badge 40 (listede) / 56 (odak kartı), DEĞİŞMEZ.

## Denetim (ajan 2):
- Üst bar ikon düğmesi dokunma 40→48 (Android en az 48 dp).
- Segment görsel 40 kalır, dokunma 48 eklendi.
- Metin bağlantılarına 48 dp dokunma alanı şartı eklendi.

## Slogan ve tutmuş uygulamaların psikolojisi (Doktor isteği)
- Slogan (site): "Herkesi tek tek arama, KimGeliyo gör." / "Kimin geleceğini tek ekranda gör." Dilin özü bu: her ekran tek bakışta "kim geliyor" sorusunu cevaplar, kaydırma yok.
- Sosyal kanıt (Partiful, Instagram): etkinlik kartında üst üste avatar yığını + "6 geliyor" sayısı hep görünür.
- Tek dokunuşla cevap (WhatsApp anketi, Partiful RSVP): davette "Geliyorum" sarı birincil, "Gelemiyorum" ikincil, ikisi de başparmak bölgesinde.
- Açık döngü (Zeigarnik): ana sayfada cevap bekleyen davet sayısı rozeti ("2 davet seni bekliyor") kullanıcıyı geri getirir.
- Küçük ödül ve ilerleme (Duolingo, Strava): sosyal puan, gelme oranı ve rozet ince bir ilerleme çubuğu ile; bir sonraki rozete kalan adım yazılır.
- Yaklaşan zaman (geri sayım) sakin tonda: "2 gün sonra", alarm rengi yok.
- Az seçenek (Hick yasası), büyük alt düğmeler (Fitts yasası): ekranda en fazla 1 sarı karar.

## ÇITA YÜKSELDİ (Doktor 19:45: "çok basit"). Sakin Gece 2: premium his
- Düz form ekranı gibi durmasın. Derinlik ve katman: zeminde koyu radyal ışık (üstte sıcak amber parıltı rgba(242,183,5,0.10-0.18), alta doğru #0B0B0B), kartlarda hafif dikey geçiş (#1C1916 -> #141210), 1dp iç parlama çizgisi (üst kenarda rgba(255,240,210,0.08)), yumuşak gölge (feDropShadow, siyah 0.5, blur 16-24).
- Sarı birincil düğme: dikey geçiş (#FFC824 -> #E0A800), altında sarı parıltı (blur 18, 0.35), üstte ince açık şerit = basılabilir 3B his.
- Özgün illüstrasyon/3B his: büyük yumuşak şekiller (bulanık daireler, ışık hüzmesi, cam efekti kartlar), etkinlik ikonları (k.badge) etrafında hafif renkli halo; avatar yığınlarında halka ve gölge.
- Tipografi daha cesur: ekran başlığı Anton 40, krem; kısa alt satır muted. Bol nefes.
- Mikro etkileşim hissi: seçili öğede parıltı, odak alanında sarı çerçeve + iç ışık, küçük ilerleme halkaları.
- Ölçü/kurallar aynı: kaydırma yok, tek sarı karar, logo, köşede kimgeliyo.com, zil, etkinlik ikonları değişmez, taşma yok.
- resvg destekler: linearGradient, radialGradient, filter (feGaussianBlur, feDropShadow), opacity, clipPath, mask. <defs> body içinde yazılabilir (id'ler benzersiz).
