/**
 * "Bize ulaşın": kullanıcı geri bildirimi (hata, eksik özellik, fikir, diğer).
 * Saf mantık burada; ekran src/app/(app)/iletisim.tsx.
 * Şimdilik yalnızca tasarım: gönderim sunucu (Supabase) kurulunca bağlanacak.
 */
import type { IconName } from '@/components/kimgeliyo/icon-data';

/** false iken "Gönder" hiçbir yere göndermez, "yakında" bilgisi gösterilir. */
export const GONDERIM_ACIK = false;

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
