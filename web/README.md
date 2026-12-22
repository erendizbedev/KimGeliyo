# Kim Geliyo! — tanıtım web sitesi

Saf statik HTML/CSS (çerçeve yok, derleme yok). Tüm yollar göreli; klasör herhangi bir hosta ve alan adına olduğu gibi taşınır.

## Dosyalar
- `index.html` ana sayfa · `hakkimizda.html` · `sss.html` · `gizlilik.html` · `kosullar.html`
- `assets/site.css` tek stil dosyası · `assets/site.js` mobil menü, menüde etkin bölüm ve kaydırınca beliriş (JS kapalıyken de site çalışır)
- `indir/KimGeliyo.apk` sitedeki tüm indirme düğmelerinin bağlandığı Android APK (şu an v0.7)
- İkonlar `index.html` başındaki tek SVG ikon setinde (`<symbol id="i-…">`); kullanım: `<svg class="i"><use href="#i-door"/></svg>`
- `assets/galeri/` uygulama ekranları (720×1600 webp, 6 dosya). Slayt ve "Nasıl çalışır" pencereleri AYNI dosyaları kullanır: yeni görüntüyü aynı adla koymak yeter. Pencerede görünen parça kayarsa `index.html` içindeki `--kay` yüzdesini değiştir (genişliğin yüzdesi kadar aşağıdan başlar)
- `assets/ikon3d/` uygulamadaki 3B etkinlik ikonları
- `assets/fonts/` Inter (başlık 700), üst animasyon için Bricolage Grotesque, slayt başlığı için Oswald (Türkçe karakter alt kümesi, woff2) · `assets/img/` logo, paylaşım görseli

## Yayına almadan önce
1. **İndirme (APK):** Tüm indirme düğmeleri `indir/KimGeliyo.apk` dosyasına bağlı. Yeni sürümde yalnızca bu dosyayı yenisiyle değiştir ve sayfalardaki `data-surum` alanlarındaki sürüm numarasını güncelle (`grep -rn data-surum web/`). Google Play'e çıkınca düğmelerin `href` değerini Play adresiyle değiştir.
2. **Gizlilik ve koşullar:** `[ ]` içindeki alanları (ad/unvan, adres, e-posta, tarih) doldur. Metinler taslaktır, hukuki danışmanlık değildir; bir hukukçuya kontrol ettir.
3. **İletişim:** Hakkımızda ve S.S.S uygulamadaki "Bize ulaşın"a yönlendirir; e-posta belli olunca eklenebilir.
4. **Paylaşım görseli (isteğe bağlı):** Alan adı belli olunca `og:image` değerini tam adresle yaz (ör. `https://alanadiniz.com/assets/img/og.png`); bazı uygulamalar göreli adresi okumaz.

## Yerelde bakmak
```
cd web && python3 -m http.server 8000
```
Tarayıcıda `http://localhost:8000`.

## Yayınlama

### GitHub Pages
Depo özel (private) ise GitHub Pages ücretli plan ister; aşağıdaki Netlify ya da Cloudflare Pages ücretsiz planla çalışır.
1. Depoda **Settings → Pages**.
2. **Source:** GitHub Actions → "Static HTML" şablonu; şablondaki `path: '.'` satırını `path: 'web'` yap ve kaydet.
3. Yayın adresi `https://<kullanıcı>.github.io/<depo>/` olur.

### Netlify
1. netlify.com → **Add new site → Import an existing project** → GitHub → bu depo.
2. **Base directory:** `web` · **Build command:** boş · **Publish directory:** `web`.
3. Deploy. Ya da `web` klasörünü app.netlify.com/drop sayfasına sürükle.

### Cloudflare Pages
1. dash.cloudflare.com → **Workers & Pages → Create → Pages → Connect to Git** → bu depo.
2. **Framework preset:** None · **Build command:** boş · **Build output directory:** `web`.
3. Save and Deploy. Adres `https://<proje>.pages.dev` olur.

## Alan adı bağlama
Alan adını aldığın firmanın (registrar) DNS panelinde:

| Kayıt | Ad | Değer |
|---|---|---|
| GitHub Pages | `www` için CNAME | `<kullanıcı>.github.io` · kök (`@`) için A kayıtları: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` |
| Netlify | `www` için CNAME | `<site-adı>.netlify.app` · kök için Netlify'ın panelde gösterdiği kayıt |
| Cloudflare Pages | Pages projesi → **Custom domains → Set up a domain**; alan adı Cloudflare'deyse kayıtları kendisi ekler, değilse gösterdiği CNAME'i gir |

Sonra hostun panelinde alan adını ekle (GitHub: Settings → Pages → Custom domain; Netlify: Domain management → Add domain) ve **HTTPS**'i aç. DNS değişikliğinin yayılması birkaç dakika ile 48 saat sürebilir.
