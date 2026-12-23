/**
 * Paylaşılan davet bağlantıları (Android App Links):
 *   https://kimgeliyo.com/e/<etkinlikId>  → etkinlik sayfası (/etkinlik/[id])
 *   https://kimgeliyo.com/u/<kullanıcıId> → kişi sayfası (/kisi/[id])
 * Uygulama yüklüyse bağlantı uygulamada açılır (app.json intentFilters, web/.well-known/assetlinks.json);
 * yüklü değilse site web/404.html ile indirme bölümüne (/#indir) gönderir.
 * Giriş yapılmamışken gelen bağlantı bekletilir, girişten sonra açılır (bekleyen-baglanti-acici.tsx).
 */
export const SITE_ADRESI = 'https://kimgeliyo.com';

const SITE_HOSTLARI = ['kimgeliyo.com', 'www.kimgeliyo.com'];
const KIMLIK = /^[A-Za-z0-9_-]{1,128}$/;

export function etkinlikBaglantisi(etkinlikId: string): string {
  return `${SITE_ADRESI}/e/${encodeURIComponent(etkinlikId)}`;
}

export function profilBaglantisi(kullaniciId: string): string {
  return `${SITE_ADRESI}/u/${encodeURIComponent(kullaniciId)}`;
}

/** Davet metnindeki paylaşım bağlantısı: metnin sonundaki. Başlıkta ya da yerde geçen bağlantılar sayılmaz. */
export function metindekiBaglanti(metin: string): string | null {
  return metin.match(/https:\/\/\S+/g)?.at(-1) ?? null;
}

/**
 * Gelen adresi uygulama içi yola çevirir; davet bağlantısı değilse null.
 * Kabul: https://kimgeliyo.com/e/<id>, kimgeliyo://e/<id>, /e/<id> (aynısı /u/ için).
 */
export function uygulamaYolu(adres: string): string | null {
  let yol = (adres ?? '').trim();
  const sema = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)(.*)$/i.exec(yol);
  if (sema) {
    const tur = sema[1].toLowerCase();
    const host = sema[2].toLowerCase();
    if (tur === 'https' || tur === 'http') {
      if (!SITE_HOSTLARI.includes(host)) return null;
      yol = sema[3];
    } else if (tur === 'kimgeliyo') {
      yol = `/${host}${sema[3]}`;
    } else {
      return null;
    }
  }
  yol = yol.replace(/[?#].*$/, '');
  const m = /^\/*(e|u)\/([^/]+)\/?$/.exec(yol);
  if (!m) return null;
  let id: string;
  try {
    id = decodeURIComponent(m[2]);
  } catch {
    return null;
  }
  if (!KIMLIK.test(id)) return null;
  return m[1] === 'e' ? `/etkinlik/${id}` : `/kisi/${id}`;
}

// Giriş yapılmamışken gelen bağlantı: (app) bölümü açılınca bir kez gidilir.
let bekleyen: string | null = null;
let uygulamaAcik = false;

/** (app) bölümü açık mı (giriş yapılmış): açıksa bağlantı doğrudan açılır, bekletilmez. */
export function uygulamaAcikAyarla(acik: boolean): void {
  uygulamaAcik = acik;
}

/** Sistemden gelen adres (+native-intent): davet bağlantısıysa uygulama yolunu döner, gerekirse bekletir. */
export function sistemAdresiniYonlendir(adres: string): string {
  const hedef = uygulamaYolu(adres);
  if (!hedef) return adres;
  if (!uygulamaAcik) bekleyen = hedef;
  return hedef;
}

/** Bekleyen yolu verir ve siler (bir kez). */
export function bekleyenYoluAl(): string | null {
  const y = bekleyen;
  bekleyen = null;
  return y;
}
