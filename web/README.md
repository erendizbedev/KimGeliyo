# Kim Geliyo! — tanıtım web sitesi

Saf statik HTML/CSS (çerçeve yok, derleme yok). Tüm yollar göreli; klasör herhangi bir hosta ve alan adına olduğu gibi taşınır.

## Dosyalar
- `index.html` ana sayfa · `hakkimizda.html` · `sss.html` · `gizlilik.html` · `kosullar.html`
- `assets/site.css` tek stil dosyası · `assets/site.js` kapı zili, mobil menü ve kaydırınca beliriş (JS kapalıyken de site çalışır)
- İkonlar `index.html` başındaki tek SVG ikon setinde (`<symbol id="i-…">`); kullanım: `<svg class="i"><use href="#i-door"/></svg>`
- `assets/fonts/` Anton ve Inter (Türkçe karakter alt kümesi, woff2) · `assets/img/` logo, ekran görüntüleri (webp), paylaşım görseli

## Yayına almadan önce
1. **İndirme bağlantısı:** `index.html` içinde `APK_LINK` yorumunu bul; altındaki `<span class="btn btn-soon" …>` öğesini yorumdaki `<a …>` satırıyla değiştir ve `href` değerine APK ya da Google Play adresini yaz. Sayfanın üstündeki ve alt çubuktaki "Yakında Android'de" düğmelerinin yazısını da "Android için indir" yapabilirsin.
2. **Gizlilik ve koşullar:** `[ ]` içindeki alanları (ad/unvan, adres, e-posta, tarih) doldur. Metinler taslaktır, hukuki danışmanlık değildir; bir hukukçuya kontrol ettir.
3. **İletişim e-postası:** `hakkimizda.html` ve `sss.html` içindeki `[iletisim@alanadiniz.com]`.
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
