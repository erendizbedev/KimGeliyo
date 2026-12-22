/**
 * Premium özel davet kartları (notlar/sonraki-guncelleme.md, madde 5.4).
 *
 * Fikir (Fambo, onaylandı): Premium kullanıcı kilitli bir sebep seçince (ör. Yastık partisi)
 * 3-4 özel tasarım kartı çıkar; seçilen kart uygulama içinde dijital şablon olarak hazırlanır
 * ve davetlinin adı kartın üstüne yazılır.
 *
 * `tasarim` alanı olan 10 kart etkinliğe özel çizim ve yazı tipi taşır (Fambo onayı, 22 Ara 2026; görseller 651-660).
 * Yastık partisi kartları (4) hâlâ TASLAKTIR; nişan ve mezuniyet eski düzendedir.
 * Kart kimliğini sunucu da denetler (api/src/premium.ts): yeni kimlik önce oraya eklenir, var olan kimlik değişmez.
 */
import { findReason } from '@/lib/event-reasons';

/** Kart süsü adı (components/kimgeliyo/invite-motifs.tsx). Tür burada tekrarlanır ki lib, bileşene bağımlı olmasın. */
export type CardMotif = 'rings' | 'cap';

/** Etkinliğe özel kart: üstte çizim, altta o etkinliğin yazı tipiyle başlık. */
export type KartTasarimi = {
  /** assets/images/davet-kartlari içindeki çizim (components/kimgeliyo/davet-gorselleri.ts) */
  gorsel: 'dogum-gunu' | 'kahvalti' | 'hali-saha' | 'sinema' | 'dugun' | 'kina' | 'kahve' | 'konser' | 'kamp' | 'oyun-gecesi';
  /** assets/fonts içindeki yazı tipi; Android'de ilk çizildiğinde okunur, açılışta yüklenmez */
  yaziTipi: string;
  /** Başlık boyu ve satır yüksekliği (dp) */
  boy: number;
  satir: number;
  /** Kenar geçişinin ve konum ikonunun ikinci rengi */
  ikincil: string;
};

export type InviteCardTemplate = {
  id: string;
  reasonKey: string;
  /** Kart seçicide görünen ad */
  name: string;
  /** Kartın ruh hâli, seçicide alt yazı */
  mood: string;
  colors: { background: string; ink: string; accent: string };
  /** components/kimgeliyo/icon-data.ts içindeki çizim adı */
  icon: string;
  /** Kartın üst başlığı */
  headline: string;
  /** Davetliye hitap: {ad} davetlinin adıyla değişir */
  greeting: string;
  /** Kısa davet cümlesi */
  line: string;
  /** Satır içi SVG süs (yoksa yalnızca `icon` çizilir) */
  motif?: CardMotif;
  /** İç çerçeve çizgisi */
  frame?: boolean;
  /** Taslak mı (son tasarım gelince false) */
  draft: boolean;
  /** Varsa kart yeni düzende çizilir */
  tasarim?: KartTasarimi;
};

export const INVITE_CARD_TEMPLATES: readonly InviteCardTemplate[] = [
  {
    id: 'yastik-gece-yarisi',
    reasonKey: 'yastik-partisi',
    name: 'Gece yarısı',
    mood: 'Lacivert gökyüzü, yıldızlar',
    colors: { background: '#141B3A', ink: '#EDE6D6', accent: '#E8B64C' },
    icon: 'moon-star',
    headline: 'YASTIK PARTİSİ',
    greeting: 'Sevgili {ad},',
    line: 'Pijamanı kap gel, gece uzun, sohbet bol.',
    draft: true,
  },
  {
    id: 'yastik-pamuk',
    reasonKey: 'yastik-partisi',
    name: 'Pamuk',
    mood: 'Açık krem, yumuşak',
    colors: { background: '#F4EEDF', ink: '#1C1A16', accent: '#C98F00' },
    icon: 'bed-double',
    headline: 'Yastıklar hazır',
    greeting: '{ad}, seni bekliyoruz!',
    line: 'Battaniyeler serildi, atıştırmalıklar yolda.',
    draft: true,
  },
  {
    id: 'yastik-kavga',
    reasonKey: 'yastik-partisi',
    name: 'Yastık kavgası',
    mood: 'Siyah sarı, enerjik',
    colors: { background: '#1A1816', ink: '#EDE6D6', accent: '#E8B64C' },
    icon: 'party-popper',
    headline: 'YASTIK KAVGASI VAR!',
    greeting: '{ad}, takımına ihtiyacımız var.',
    line: 'En iyi yastığını getir, kazanan sabah kahvaltısını seçer.',
    draft: true,
  },
  {
    id: 'yastik-film-gecesi',
    reasonKey: 'yastik-partisi',
    name: 'Film gecesi',
    mood: 'Bordo, sinema havası',
    colors: { background: '#3A1018', ink: '#F6E7D8', accent: '#E8B64C' },
    icon: 'clapperboard',
    headline: 'Pijama & film',
    greeting: 'Sevgili {ad},',
    line: 'Patlamış mısır bizden, film seçimi senden.',
    draft: true,
  },
  {
    id: 'nisan-sampanya',
    reasonKey: 'nisan',
    name: 'Şampanya',
    mood: 'Sıcak altın, yüzük',
    colors: { background: '#2B2112', ink: '#F7EBD0', accent: '#E8C777' },
    icon: 'gem',
    motif: 'rings',
    frame: true,
    headline: 'NİŞANIMIZA BEKLERİZ',
    greeting: 'Sevgili {ad},',
    line: 'Mutluluğumuzu en güzel sen paylaşırsın. Yüzükler takılırken yanımızda ol.',
    draft: false,
  },
  {
    id: 'mezuniyet-kep',
    reasonKey: 'mezuniyet',
    name: 'Kep',
    mood: 'Lacivert ve altın, kep',
    colors: { background: '#0F1B3D', ink: '#F1EBDA', accent: '#E4B94A' },
    icon: 'graduation-cap',
    motif: 'cap',
    frame: true,
    headline: 'MEZUNİYET TÖRENİ',
    greeting: 'Sevgili {ad},',
    line: 'Emeğin karşılığını alıyoruz. Kep havaya atılırken yanımızda ol.',
    draft: false,
  },
  {
    id: 'dogum-konfeti',
    reasonKey: 'dogum-gunu',
    name: 'Pasta',
    mood: 'Pembe, pasta ve balonlar',
    colors: { background: '#3A1630', ink: '#F3EDE2', accent: '#F5A9C8' },
    icon: 'cake',
    headline: 'Pasta kesiyoruz!',
    greeting: 'Sevgili {ad},',
    line: 'Bir dilimi senin, dilekler hepimizin.',
    draft: false,
    tasarim: { gorsel: 'dogum-gunu', yaziTipi: 'Davet-DogumGunu', boy: 33, satir: 42, ikincil: '#CDB8F5' },
  },
  {
    id: 'kahvalti-cay',
    reasonKey: 'kahvalti',
    name: 'Sabah çayı',
    mood: 'Şeftali, ince belli çay ve simit',
    colors: { background: '#3B2114', ink: '#F3EDE2', accent: '#F8C6A8' },
    icon: 'croissant',
    headline: 'Çaylar demlendi',
    greeting: 'Sevgili {ad},',
    line: 'Masada bir yer de senin.',
    draft: false,
    tasarim: { gorsel: 'kahvalti', yaziTipi: 'Davet-Kahvalti', boy: 32, satir: 56, ikincil: '#F5CF4A' },
  },
  {
    id: 'hali-saha-isik',
    reasonKey: 'hali-saha',
    name: 'Gece maçı',
    mood: 'Yeşil, ışıklı saha',
    colors: { background: '#0E3325', ink: '#F3EDE2', accent: '#A9E8CB' },
    icon: 'ball-football',
    headline: 'KADRODASIN',
    greeting: 'Sevgili {ad},',
    line: 'Bağcıkları sıkı bağla, maç bizim.',
    draft: false,
    tasarim: { gorsel: 'hali-saha', yaziTipi: 'Davet-HaliSaha', boy: 52, satir: 60, ikincil: '#A8D4F5' },
  },
  {
    id: 'sinema-perde',
    reasonKey: 'sinema',
    name: 'Perde',
    mood: 'Bordo perde, patlamış mısır',
    colors: { background: '#33101F', ink: '#F3EDE2', accent: '#F5CF4A' },
    icon: 'clapperboard',
    headline: 'Işıklar sönüyor',
    greeting: 'Sevgili {ad},',
    line: 'Patlamış mısırını kap, film başlıyor.',
    draft: false,
    tasarim: { gorsel: 'sinema', yaziTipi: 'Davet-Sinema', boy: 30, satir: 40, ikincil: '#F5A9C8' },
  },
  {
    id: 'dugun-fildisi',
    reasonKey: 'dugun',
    name: 'Çelenk',
    mood: 'Altın yüzükler ve çiçekler',
    colors: { background: '#29220F', ink: '#F3EDE2', accent: '#F2D58A' },
    icon: 'gem',
    headline: 'Düğünümüz var',
    greeting: 'Sevgili {ad},',
    line: 'Bu mutlu günde yanımızda ol.',
    draft: false,
    tasarim: { gorsel: 'dugun', yaziTipi: 'Davet-Dugun', boy: 39, satir: 56, ikincil: '#FBE3EC' },
  },
  {
    id: 'kina-bordo',
    reasonKey: 'kina',
    name: 'Bordo kına',
    mood: 'Bordo ve altın, mumlar',
    colors: { background: '#4A0C1A', ink: '#F3EDE2', accent: '#F0B85A' },
    icon: 'hand-heart',
    headline: 'Kınamız var',
    greeting: 'Sevgili {ad},',
    line: 'Türküler, eller, bir yürek dolusu dilek.',
    draft: false,
    tasarim: { gorsel: 'kina', yaziTipi: 'Davet-Kina', boy: 34, satir: 44, ikincil: '#F28AA3' },
  },
  {
    id: 'kahve-fincan',
    reasonKey: 'kahve',
    name: 'Fincan',
    mood: 'Kahve tonları, sıcak fincan',
    colors: { background: '#2E1A10', ink: '#F3EDE2', accent: '#F6C9A6' },
    icon: 'coffee',
    headline: 'Kırk yıl\nhatırı var',
    greeting: 'Sevgili {ad},',
    line: 'Bir fincan kahve, bol bol sohbet.',
    draft: false,
    tasarim: { gorsel: 'kahve', yaziTipi: 'Davet-Kahve', boy: 33, satir: 41, ikincil: '#F5A9C8' },
  },
  {
    id: 'konser-sahne',
    reasonKey: 'konser',
    name: 'Sahne',
    mood: 'Mor ışıklar, mikrofon',
    colors: { background: '#23164A', ink: '#F3EDE2', accent: '#CDB8F5' },
    icon: 'mic-vocal',
    headline: 'Sesi aç,\ngeliyoruz',
    greeting: 'Sevgili {ad},',
    line: 'Nakaratı hep birlikte söyleriz.',
    draft: false,
    tasarim: { gorsel: 'konser', yaziTipi: 'Davet-Konser', boy: 34, satir: 43, ikincil: '#A9E8CB' },
  },
  {
    id: 'kamp-yildiz',
    reasonKey: 'kamp',
    name: 'Yıldızlı gece',
    mood: 'Lacivert gece, çadır ve ateş',
    colors: { background: '#141B3A', ink: '#F3EDE2', accent: '#A8D4F5' },
    icon: 'tent',
    headline: 'Yıldızların\naltında',
    greeting: 'Sevgili {ad},',
    line: 'Ateşin başında bir yer de senin.',
    draft: false,
    tasarim: { gorsel: 'kamp', yaziTipi: 'Davet-Kamp', boy: 32, satir: 42, ikincil: '#F8C6A8' },
  },
  {
    id: 'oyun-zar',
    reasonKey: 'oyun-gecesi',
    name: 'Zarlar',
    mood: 'Mor, zarlar ve oyun tahtası',
    colors: { background: '#1E1838', ink: '#F3EDE2', accent: '#CDB8F5' },
    icon: 'dices',
    headline: 'Zarlar atıldı',
    greeting: 'Sevgili {ad},',
    line: 'Taşını seç, bahaneni evde bırak.',
    draft: false,
    tasarim: { gorsel: 'oyun-gecesi', yaziTipi: 'Davet-Oyun', boy: 30, satir: 40, ikincil: '#F5CF4A' },
  },
];

/** Sebebe ait kart şablonları (yoksa boş). */
export function cardsForReason(reasonKey: string | null | undefined): InviteCardTemplate[] {
  if (!reasonKey) return [];
  return INVITE_CARD_TEMPLATES.filter((c) => c.reasonKey === reasonKey);
}

export function findCard(id: string | null | undefined): InviteCardTemplate | undefined {
  return INVITE_CARD_TEMPLATES.find((c) => c.id === id);
}

/** Kart bu sebeple kullanılabilir mi? */
export function isCardForReason(cardId: string | null | undefined, reasonKey: string | null | undefined): boolean {
  const c = findCard(cardId);
  return !!c && c.reasonKey === reasonKey;
}

export type CardTextInput = { guestName: string; hostName: string; title: string; when: string; place?: string };

/** Davetliye özel kart metni: davetlinin adı kartın üstüne yazılır. */
export function renderCard(t: InviteCardTemplate, input: CardTextInput) {
  const guest = input.guestName.trim() || 'Davetli';
  const host = input.hostName.trim() || 'Bir arkadaşın';
  return {
    headline: t.headline,
    greeting: t.greeting.replaceAll('{ad}', guest),
    line: t.line,
    title: input.title.trim() || findReason(t.reasonKey)?.label || '',
    when: input.when,
    place: input.place?.trim() || '',
    signature: t.tasarim ? `${host} seni bekliyor` : `Sevgilerle, ${host}`,
  };
}
