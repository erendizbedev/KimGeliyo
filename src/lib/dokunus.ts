import type { SesAdi } from '@/lib/ses-katalog';
import { sesCal } from '@/lib/ses';
import { titret, type TitresimTuru } from '@/lib/titresim';

/**
 * Uygulamanın tek ses ve titreşim haritası (sesler: marka seti v6, Fambo onayladı 24 Ara 2026; docs/ses/marka-v6/README.md).
 * Ekranlar yalnızca `dokunus('an')` çağırır; ne çalacağı ve nasıl titreyeceği burada değişir.
 * Dört ana sekme arası geçişte, yan menüde ve kaydırmada hiçbiri yoktur: oralara çağrı eklenmez.
 */
export const DOKUNUSLAR = {
  /** "+ Oluştur" */
  olustur: { ses: 'dugme_tok', titresim: 'orta' },
  /** "Uygulama sesleri" açıldı: örnek ses. */
  sesAcildi: { ses: 'dugme_tok', titresim: 'hafif' },
  /** Geliyorum yanıtı ya da doğru parola işlendi. */
  geliyorum: { ses: 'geliyorum', titresim: 'basari' },
  /** Gelemem yanıtı işlendi. */
  gelemem: { ses: 'gelemem', titresim: 'orta' },
  /** Etkinlik oluştu, giriş/kayıt oldu, Premium açıldı, etkinlik kapandı. */
  oldu: { ses: 'oldu', titresim: 'basari' },
  /** Sunucu işlemi yapamadı. */
  olmadi: { ses: 'olmadi', titresim: 'hata' },
  /** Geri, oklar, seçim, tepki, paylaş. */
  hafif: { titresim: 'hafif' },
  /** Silme sorusu, çıkış, hak doldu. */
  uyari: { titresim: 'orta' },
  /** Eksik ya da yanlış alan. */
  eksik: { titresim: 'hata' },
  /** Kopyalandı, kaydedildi, istek kabul edildi. */
  tamam: { titresim: 'basari' },
} as const satisfies Record<string, { ses?: SesAdi; titresim: TitresimTuru }>;

export type Dokunus = keyof typeof DOKUNUSLAR;

export function dokunus(an: Dokunus): void {
  const d: { ses?: SesAdi; titresim: TitresimTuru } = DOKUNUSLAR[an];
  if (d.ses) sesCal(d.ses);
  titret(d.titresim);
}
