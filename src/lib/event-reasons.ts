/** "Kim Geliyo?" buluşma sebepleri. Seçim penceresinde bu sırayla listelenir. */
/** icon: components/kimgeliyo/icon-data.ts içindeki çizim adı. */
export type EventReason = { key: string; label: string; icon: string; emoji: string };

export const EVENT_REASONS: readonly EventReason[] = [
  { key: 'konser', label: 'Konser', icon: 'mic-vocal', emoji: '🎤' },
  { key: 'hali-saha', label: 'Halı saha', icon: 'volleyball', emoji: '⚽' },
  { key: 'aile-ziyareti', label: 'Aile ziyareti', icon: 'users-round', emoji: '👨‍👩‍👧' },
  { key: 'cenaze', label: 'Cenaze merasimi', icon: 'bird', emoji: '🕊️' },
  { key: 'toplanti', label: 'Toplantı', icon: 'briefcase', emoji: '💼' },
  { key: 'sohbet', label: 'Sohbet muhabbet', icon: 'messages-square', emoji: '💬' },
  { key: 'kahve', label: 'Kahve buluşması', icon: 'coffee', emoji: '☕' },
  { key: 'ozledim', label: 'Özledim', icon: 'heart', emoji: '💛' },
  { key: 'bebek-ziyareti', label: 'Bebek ziyareti', icon: 'baby', emoji: '👶' },
  { key: 'dogum-gunu', label: 'Doğum günü', icon: 'cake', emoji: '🎂' },
  { key: 'aksam-yemegi', label: 'Akşam yemeği', icon: 'utensils', emoji: '🍽️' },
  { key: 'kahvalti', label: 'Kahvaltı', icon: 'croissant', emoji: '🥐' },
  { key: 'ev-misafirligi', label: 'Ev misafirliği', icon: 'house', emoji: '🏠' },
  { key: 'dugun', label: 'Düğün', icon: 'gem', emoji: '💍' },
  { key: 'nisan', label: 'Nişan', icon: 'flower', emoji: '💐' },
  { key: 'kina', label: 'Kına gecesi', icon: 'hand-heart', emoji: '🌺' },
  { key: 'sunnet', label: 'Sünnet düğünü', icon: 'crown', emoji: '👑' },
  { key: 'askerlik', label: 'Askerlik uğurlaması', icon: 'shield', emoji: '🎖️' },
  { key: 'hasta-ziyareti', label: 'Hasta ziyareti', icon: 'hospital', emoji: '🌷' },
  { key: 'hayirli-olsun', label: 'Yeni ev, hayırlı olsun', icon: 'key-round', emoji: '🔑' },
  { key: 'mezuniyet', label: 'Mezuniyet', icon: 'graduation-cap', emoji: '🎓' },
  { key: 'sinema', label: 'Sinema', icon: 'clapperboard', emoji: '🎬' },
  { key: 'piknik', label: 'Piknik', icon: 'tree-pine', emoji: '🧺' },
  { key: 'kamp', label: 'Kamp', icon: 'tent', emoji: '🏕️' },
  { key: 'tatil', label: 'Tatil', icon: 'tree-palm', emoji: '🏖️' },
  { key: 'tiyatro', label: 'Tiyatro', icon: 'drama', emoji: '🎭' },
  { key: 'mangal', label: 'Mangal', icon: 'flame', emoji: '🔥' },
  { key: 'alisveris', label: 'Alışveriş', icon: 'shopping-bag', emoji: '🛍️' },
  { key: 'mac-izleme', label: 'Maç izleme', icon: 'tv', emoji: '📺' },
  { key: 'oyun-gecesi', label: 'Oyun gecesi', icon: 'dices', emoji: '🎲' },
  { key: 'spor', label: 'Spor / yürüyüş', icon: 'footprints', emoji: '🏃' },
  { key: 'ders', label: 'Ders çalışma', icon: 'book-open', emoji: '📚' },
  { key: 'iftar', label: 'İftar', icon: 'moon-star', emoji: '🌙' },
  { key: 'bayramlasma', label: 'Bayramlaşma', icon: 'handshake', emoji: '🤝' },
  { key: 'ugurlama', label: 'Uğurlama / karşılama', icon: 'plane', emoji: '✈️' },
  { key: 'parti', label: 'Parti', icon: 'party-popper', emoji: '🎉' },
  { key: 'diger', label: 'Diğer', icon: 'sparkles', emoji: '✨' },
];

export function findReason(key: string | null | undefined): EventReason | undefined {
  return EVENT_REASONS.find((r) => r.key === key);
}
