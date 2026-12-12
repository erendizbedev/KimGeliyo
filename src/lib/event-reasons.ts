/** "Kim Geliyo?" buluşma sebepleri. Seçim penceresinde bu sırayla listelenir (en sık ve neşeli buluşmalar önde, Cenaze merasimi en sonda; anahtarlar değişmez). */
/**
 * icon: components/kimgeliyo/icon-data.ts içindeki çizim adı.
 * premium: true ise sebep yalnızca Premium kullanıcılara açıktır; listede kilitle görünür.
 *
 * Kilitli sebepler (notlar/sonraki-guncelleme.md, bölüm 4):
 * - 4.1 Bazı sebepler Premium'a özel, yanında kilit (Fambo'nun kararı)  → `premium: true`
 * - 4.2 "Yastık partisi" eklendi ve kilitli (Fambo'nun kararı)
 * - 4.3 Kilitli: Yastık partisi, Okey partisi, Monopoly, Gaming / YouTube, Date (13 Aralık 2026, Premium seçeneği 1).
 * - 4.4 "Balo" ve 4.5 "Kitap okuma": KARAR BEKLİYOR, listeye eklenmedi.
 *   Eklenirse: { key: 'balo', ... } / { key: 'kitap-okuma', ... } satırı yazılır, ikon icon-data.ts'e eklenir.
 */
export type EventReason = { key: string; label: string; icon: string; emoji: string; premium?: true };

export const EVENT_REASONS: readonly EventReason[] = [
  { key: 'dogum-gunu', label: 'Doğum günü', icon: 'cake', emoji: '🎂' },
  { key: 'aksam-yemegi', label: 'Akşam yemeği', icon: 'utensils', emoji: '🍽️' },
  { key: 'kahve', label: 'Kahve buluşması', icon: 'coffee', emoji: '☕' },
  { key: 'kahvalti', label: 'Kahvaltı', icon: 'croissant', emoji: '🥐' },
  { key: 'hali-saha', label: 'Halı saha', icon: 'ball-football', emoji: '⚽' },
  { key: 'konser', label: 'Konser', icon: 'mic-vocal', emoji: '🎤' },
  { key: 'sohbet', label: 'Sohbet muhabbet', icon: 'messages-square', emoji: '💬' },
  { key: 'ozledim', label: 'Özledim', icon: 'heart', emoji: '💛' },
  { key: 'ev-misafirligi', label: 'Ev misafirliği', icon: 'house', emoji: '🏠' },
  { key: 'bebek-ziyareti', label: 'Bebek ziyareti', icon: 'baby', emoji: '👶' },
  { key: 'aile-ziyareti', label: 'Aile ziyareti', icon: 'users-round', emoji: '👨‍👩‍👧' },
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
  { key: 'okey-partisi', label: 'Okey partisi', icon: 'blocks', emoji: '🀄', premium: true },
  { key: 'monopoly', label: 'Monopoly', icon: 'landmark', emoji: '🎩', premium: true },
  { key: 'gaming', label: 'Gaming / YouTube', icon: 'gamepad-2', emoji: '🎮', premium: true },
  { key: 'date', label: 'Date', icon: 'heart-handshake', emoji: '❤️', premium: true },
  { key: 'yastik-partisi', label: 'Yastık partisi', icon: 'bed-double', emoji: '🛏️', premium: true },
  { key: 'toplanti', label: 'Toplantı', icon: 'briefcase', emoji: '💼' },
  { key: 'diger', label: 'Diğer', icon: 'sparkles', emoji: '✨' },
  { key: 'cenaze', label: 'Cenaze merasimi', icon: 'candle', emoji: '🕊️' },
];

export function findReason(key: string | null | undefined): EventReason | undefined {
  return EVENT_REASONS.find((r) => r.key === key);
}

/** Sebep Premium'a özel mi? Bilinmeyen sebep kilitli sayılmaz (doğrulama ayrıca reddeder). */
export function isPremiumReason(key: string | null | undefined): boolean {
  return findReason(key)?.premium === true;
}

/** Premium'a özel sebeplerin anahtarları (liste sırasıyla). */
export const PREMIUM_REASON_KEYS: readonly string[] = EVENT_REASONS.filter((r) => r.premium).map((r) => r.key);
