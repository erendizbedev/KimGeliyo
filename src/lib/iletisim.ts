/**
 * "Bize ulaşın": kullanıcı geri bildirimi (hata, eksik özellik, fikir, diğer).
 * Saf mantık burada; ekran src/app/(app)/iletisim.tsx.
 * Gönderim: Kim Geliyo? sunucusu POST /geri-bildirim (API.md 11), oturum gerekir.
 * Konu, mesaj, cihaz ve isteğe bağlı tek ekran görüntüsü (JPEG, en çok 400 KB) gider.
 */
import type { IconName } from '@/components/kimgeliyo/icon-data';

/** false iken "Gönder" hiçbir yere göndermez, "yakında" bilgisi gösterilir. */
export const GONDERIM_ACIK = true;

export type KonuId = 'hata' | 'eksik' | 'fikir' | 'diger';

export type Konu = {
  id: KonuId;
  baslik: string;
  alt: string;
  ikon: IconName;
  /** Konu seçilince botun sorduğu soru. */
  soru: string;
  /** Mesaj kutusundaki ipucu. */
  ipucu: string;
};

export const KONULAR: readonly Konu[] = [
  {
    id: 'hata',
    baslik: 'Hata',
    alt: 'Bir şey bozuk',
    ikon: 'circle-x',
    soru: 'Eyvah! Ne oldu, hangi ekrandaydın?',
    ipucu: 'Örn: Etkinlik oluştururken "Gönder"e basınca uygulama kapandı.',
  },
  {
    id: 'eksik',
    baslik: 'Eksik özellik',
    alt: 'Şu da olsa',
    ikon: 'plus',
    soru: 'Neyi arayıp bulamadın?',
    ipucu: 'Örn: Etkinliğe davet ettiğim kişiyi sonradan çıkaramıyorum.',
  },
  {
    id: 'fikir',
    baslik: 'Fikir',
    alt: 'Aklıma geldi',
    ikon: 'sparkles',
    soru: 'Dinliyoruz! Fikrin ne?',
    ipucu: 'Örn: Doğum günlerinde arkadaşlara otomatik hatırlatma gelsin.',
  },
  {
    id: 'diger',
    baslik: 'Diğer',
    alt: 'Başka bir şey',
    ikon: 'message-circle',
    soru: 'Buyur, seni dinliyoruz.',
    ipucu: 'Aklındakini yaz.',
  },
];

/** Ekran görüntüsü sınırları (sunucuyla aynı: API.md 11). */
export const EK_EN_BUYUK_BAYT = 400 * 1024;
export const EK_EN_UZUN_KENAR = 1280;

export const MESAJ_EN_AZ = 10;
export const MESAJ_EN_COK = 1000;

export function konuBul(id: string | null | undefined): Konu | undefined {
  return KONULAR.find((k) => k.id === id);
}

/** Mesaj gönderilebilir mi? Hata metni ya da null döner. */
export function mesajHatasi(mesaj: string): string | null {
  const m = mesaj.trim();
  if (m.length < MESAJ_EN_AZ) return `En az ${MESAJ_EN_AZ} karakter yaz.`;
  if (m.length > MESAJ_EN_COK) return `En fazla ${MESAJ_EN_COK} karakter.`;
  return null;
}

export type CihazBilgisi = { platform: string; surum: string; uygulama: string };

export type GeriBildirim = {
  id: string;
  konu: KonuId;
  mesaj: string;
  kullanici: string;
  cihaz: CihazBilgisi;
  ekranGoruntusu?: string;
  tarih: string;
};

export function geriBildirimOlustur(g: {
  konu: KonuId;
  mesaj: string;
  kullanici: string;
  cihaz: CihazBilgisi;
  ekranGoruntusu?: string | null;
  simdi?: Date;
}): GeriBildirim {
  const simdi = g.simdi ?? new Date();
  return {
    id: `gb-${simdi.getTime().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    konu: g.konu,
    mesaj: g.mesaj.trim(),
    kullanici: g.kullanici,
    cihaz: g.cihaz,
    ...(g.ekranGoruntusu ? { ekranGoruntusu: g.ekranGoruntusu } : {}),
    tarih: simdi.toISOString(),
  };
}

export function cihazMetni(c: CihazBilgisi): string {
  return `${c.platform} ${c.surum} · KimGeliyo? v${c.uygulama}`;
}

export type GonderDeps = {
  baseUrl: string;
  fetch: typeof fetch;
  getToken: () => Promise<string | null>;
  timeoutMs?: number;
};

/** Ekran görüntüsü (en çok 400 KB) yavaş bağlantıda da gidebilsin diye diğer isteklerden (15 sn) uzun. */
const GONDERIM_SURESI_MS = 30_000;

/** Sunucuya gönderir. Başarıda null, değilse kullanıcıya gösterilecek hata metni döner; hata fırlatmaz. */
export async function geriBildirimGonder(
  deps: GonderDeps,
  g: { konu: KonuId; mesaj: string; platform: string; osVersion: string; appVersion: string; ek?: string | null },
): Promise<string | null> {
  const kesici = new AbortController();
  let sureDoldu = false;
  let sayac: ReturnType<typeof setTimeout> | undefined;
  try {
    const token = await deps.getToken().catch(() => null);
    if (!token) return 'Göndermek için giriş yapmalısın.';
    sayac = setTimeout(() => {
      sureDoldu = true;
      kesici.abort();
    }, deps.timeoutMs ?? GONDERIM_SURESI_MS);
    const res = await deps.fetch(`${deps.baseUrl.replace(/\/+$/, '')}/geri-bildirim`, {
      method: 'POST',
      signal: kesici.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        konu: g.konu,
        mesaj: g.mesaj.trim(),
        platform: g.platform,
        os_version: g.osVersion,
        app_version: g.appVersion,
        ...(g.ek ? { ek: g.ek } : {}),
      }),
    });
    if (res.ok) return null;
    if (res.status === 429) return 'Bugün çok mesaj gönderdin, yarın tekrar dene.';
    if (res.status === 401) return 'Oturumun kapanmış, tekrar giriş yapıp dene.';
    if (res.status === 413 || (res.status === 400 && g.ek)) return 'Ekran görüntüsü gönderilemedi. Kaldırıp tekrar dene.';
    return 'Mesaj gönderilemedi, biraz sonra tekrar dene.';
  } catch {
    if (sureDoldu) return 'Sunucudan cevap gelmedi. Bağlantını kontrol edip tekrar dene.';
    return 'Bağlantı yok gibi, internetini kontrol edip tekrar dene.';
  } finally {
    clearTimeout(sayac);
  }
}

/** Gönderimden sonra kullanıcıya gösterilen net onay cümlesi. */
export function onayMetni(konu: KonuId, ekVar: boolean): string {
  const k = konuBul(konu)?.baslik ?? 'Mesaj';
  return `${k} mesajın${ekVar ? ' ve ekran görüntün' : ''} bize ulaştı. Teşekkürler!`;
}
