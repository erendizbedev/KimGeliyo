import { haftaBasi } from '@/lib/zaman-secici';

/** Etkinlikler > Sıradaki listesindeki tarih kümeleri (tasarım 17). */
export type EtkinlikGrubu = 'bugun' | 'buHafta' | 'gelecekHafta' | 'sonra';

export const GRUP_SIRASI: readonly EtkinlikGrubu[] = ['bugun', 'buHafta', 'gelecekHafta', 'sonra'];

export const GRUP_ETIKETI: Record<EtkinlikGrubu, string> = {
  bugun: 'Bugün',
  buHafta: 'Bu hafta',
  gelecekHafta: 'Gelecek hafta',
  sonra: 'Sonra',
};

/**
 * Başlangıç zamanının şimdiye göre kümesi (yerel saat, hafta pazartesi başlar).
 * Bugün bitmeden başlayan (başlamış olanlar dahil) "bugün"; sonra bu haftanın kalanı, gelecek hafta, daha sonrası.
 */
export function etkinlikGrubu(startsMs: number, nowMs: number): EtkinlikGrubu {
  const bugun = new Date(nowMs);
  const yarin = new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() + 1).getTime();
  if (Number.isNaN(startsMs) || startsMs < yarin) return 'bugun';
  const pzt = haftaBasi(bugun);
  const haftaSonu = new Date(pzt.getFullYear(), pzt.getMonth(), pzt.getDate() + 7).getTime();
  if (startsMs < haftaSonu) return 'buHafta';
  const gelecekSonu = new Date(pzt.getFullYear(), pzt.getMonth(), pzt.getDate() + 14).getTime();
  return startsMs < gelecekSonu ? 'gelecekHafta' : 'sonra';
}

/** Öğeleri sırası bozulmadan kümelere ayırır; boş kümeler atlanır. */
export function grupla<T>(items: readonly T[], startsAt: (t: T) => string, nowMs: number): { key: EtkinlikGrubu; label: string; items: T[] }[] {
  const kova = new Map<EtkinlikGrubu, T[]>();
  for (const it of items) {
    const k = etkinlikGrubu(Date.parse(startsAt(it)), nowMs);
    const l = kova.get(k);
    if (l) l.push(it);
    else kova.set(k, [it]);
  }
  return GRUP_SIRASI.filter((k) => kova.has(k)).map((k) => ({ key: k, label: GRUP_ETIKETI[k], items: kova.get(k) ?? [] }));
}

/** Ana sayfadaki "Tüm etkinlikler" alt satırının parçaları; 0 olanlar yazılmaz. */
export function tumEtkinlikOzeti(davet: number, siradaki: number): { davet: string | null; siradaki: string | null; bos: boolean } {
  return {
    davet: davet > 0 ? `${davet} davet yanıt bekliyor` : null,
    siradaki: siradaki > 0 ? `${siradaki} sıradaki` : null,
    bos: davet <= 0 && siradaki <= 0,
  };
}

/** Başlayalı ne kadar oldu: "20 dk", "2 saat", "3 gün" (CANLI kartları). */
export function gecenSure(startsAt: string, now: number) {
  const dk = Math.max(1, Math.floor((now - Date.parse(startsAt)) / 60e3));
  if (dk < 60) return `${dk} dk`;
  const saat = Math.floor(dk / 60);
  return saat < 24 ? `${saat} saat` : `${Math.floor(saat / 24)} gün`;
}

/** "Mert", "Mert ve Zeynep", "Mert, Zeynep ve Ali", "Mert, Zeynep ve 2 kişi". */
export function gelenAdlari(adlar: string[]) {
  if (adlar.length <= 2) return adlar.join(' ve ');
  if (adlar.length === 3) return `${adlar[0]}, ${adlar[1]} ve ${adlar[2]}`;
  return `${adlar[0]}, ${adlar[1]} ve ${adlar.length - 2} kişi`;
}
