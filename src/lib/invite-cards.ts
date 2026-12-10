/**
 * Premium özel davet kartları (notlar/sonraki-guncelleme.md, madde 5.4).
 *
 * Fikir (Fambo, onaylandı): Premium kullanıcı kilitli bir sebep seçince (ör. Yastık partisi)
 * 3-4 özel tasarım kartı çıkar; seçilen kart uygulama içinde dijital şablon olarak hazırlanır
 * ve davetlinin adı kartın üstüne yazılır.
 *
 * DURUM: Kartların son tasarımları ve hangi sebeplerde olacağı BELİRLENMEDİ.
 * Aşağıdaki 4 kart, markanın renkleriyle hazırlanmış TASLAK şablonlardır. Gerçek tasarımlar
 * gelince yalnızca bu listeyi değiştirmek yeter; kart seçici ve önizleme bu veriden çizilir.
 * Yeni bir sebebe kart eklemek için `reasonKey` o sebep olan yeni satırlar yazılır.
 */
import { findReason } from '@/lib/event-reasons';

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
  /** Taslak mı (son tasarım gelince false) */
  draft: boolean;
};

export const INVITE_CARD_TEMPLATES: readonly InviteCardTemplate[] = [
  {
    id: 'yastik-gece-yarisi',
    reasonKey: 'yastik-partisi',
    name: 'Gece yarısı',
    mood: 'Lacivert gökyüzü, yıldızlar',
    colors: { background: '#141B3A', ink: '#EFE9DA', accent: '#F2B705' },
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
    colors: { background: '#0B0B0B', ink: '#EFE9DA', accent: '#F2B705' },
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
    colors: { background: '#3A1018', ink: '#F6E7D8', accent: '#F2B705' },
    icon: 'clapperboard',
    headline: 'Pijama & film',
    greeting: 'Sevgili {ad},',
    line: 'Patlamış mısır bizden, film seçimi senden.',
    draft: true,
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
    signature: `Sevgilerle, ${host}`,
  };
}
