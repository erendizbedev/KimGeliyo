/**
 * Etkinlik hikayesi (tasarım H1, hava durumu YOK): sebebe göre söz havuzu ve küçük hatırlatmalar.
 * Her davetli kendi sözünü görür (kullanıcı + etkinlik kimliğine göre seçilir); dokununca sıradaki gelir.
 */
import { reasonTier, type PointTier } from '@/lib/event-points';

export type EventStory = { lines: readonly string[]; tips: string | null };

const BY_REASON: Record<string, EventStory> = {
  'hali-saha': {
    lines: [
      '90 dakika koş, 1 hafta konuş. ⚽🔥',
      'Rakip takım ısınıyor. Kramponları bağla, bu akşam skor bizim! 🥅',
      'Ter atılan her maç, kalbe iyi gelir. 💪⚽',
      'Kaleci kim olacak? Geç kalan kaleye geçer. 🧤😄',
      'Bu akşam sahada en çok koşan sen ol. 🏃‍♂️⚽',
      'Pas ver, gol at, maçtan sonra çay bizden. ☕⚽',
    ],
    tips: '💧 Su şişeni unutma · 🧦 Yedek çorap · 🏃 10 dk ısınma',
  },
  spor: {
    lines: ['Bugün atılan her adım yarına yatırım. 🏃', 'Beraber yürünen yol kısalır. 👟', 'Kalbin teşekkür edecek. ❤️‍🔥'],
    tips: '💧 Su · 👟 Rahat ayakkabı',
  },
  piknik: {
    lines: ['Temiz havada yenen her lokma iki kat lezzetli. 🧺🍉', 'Çimen, güneş, çay. Gerisi sohbet. 🌳☕', 'Sepeti doldur, telefonu cebe koy. 🥪🌼'],
    tips: '🧺 Örtü · 🍉 Meyve · 🗑️ Çöp poşeti',
  },
  mangal: {
    lines: ['Közler hazır, sucuk sıraya girdi. 🔥', 'Mangalın başında dostluk pişer. 🍖', 'Ateşi yakan gelir, eti çeviren alkışlanır. 👏🔥'],
    tips: '🔥 Kömür · 🧂 Tuz · 🥤 İçecek',
  },
  kamp: {
    lines: ['Ateş, yıldızlar, gitar. Gerisini gece halleder. 🏕️✨', 'Şehirden bir gece uzak, dertlerden kilometrelerce. 🌲', 'Kahve kamp ateşinde bir başka. ☕🔥'],
    tips: '🔦 Fener · 🧥 Kalın mont · 🔋 Powerbank',
  },
  'okey-partisi': {
    lines: ['Taşlar dizildi, çay demlendi. Okey kimde kalacak? 🫖', 'Bu akşam çifte gidecek cesur kim? 🀄', 'Eli bitiren çayı demler. ☕😄'],
    tips: '🫖 Çay · 🍪 Kuruyemiş',
  },
  monopoly: {
    lines: ['Bu akşam emlak kralı kim olacak? Kira toplamaya hazır ol. 💸', 'Hapisten çıkış kartını sakla, lazım olacak. 🎩', 'Bir otel, iki otel… Sonra herkes iflas. 🏨😄'],
    tips: '🎲 Zarlar · 🍿 Atıştırmalık',
  },
  gaming: {
    lines: ['Kollar şarjda, cipsler hazır. 🎮', 'Bu akşam ekip tamam, lobi açık. 🕹️', 'Yayın başlıyor, beraber izleyelim. 📺', 'Kaybeden bir sonraki turda atıştırmalık getirir. 🍕🎮'],
    tips: '🔋 Kollar şarjda · 🎧 Kulaklık',
  },
  date: {
    lines: ['Güzel bir akşam için her şey hazır. ❤️', 'Biraz sohbet, biraz kahkaha. 🌹', 'Bu akşam telefon sessizde. 🕯️'],
    tips: null,
  },
  kahve: { lines: ['Bir kahvenin 40 yıl hatırı var. ☕', 'Köpüğü bol, sohbeti uzun olsun. ☕💬'], tips: null },
  kahvalti: { lines: ['Güne güzel başlamanın en kısa yolu: kahvaltı sofrası. 🥐🍳', 'Çay demde, simit sıcak. 🫖'], tips: null },
  'dogum-gunu': { lines: ['Mumu sen üfletmezsen kim? 🎂🎉', 'Bir yaş daha, bir kutlama daha. 🎈'], tips: '🎁 Hediye · 🕯️ Mum' },
  konser: { lines: ['Sahne ışıkları yanınca en önde ol. 🎤', 'Bu akşam en sevdiğimiz şarkı canlı. 🎶'], tips: '🎟️ Bilet · 🔋 Şarjlı telefon' },
  sinema: { lines: ['Perde açılıyor, patlamış mısır bizden. 🍿🎬'], tips: '🎟️ Bilet' },
  tiyatro: { lines: ['Perde açılıyor, ilk sıra bizim. 🎭'], tips: '🎟️ Bilet' },
  'mac-izleme': { lines: ['Formalar giyildi, maç başlıyor. 📺⚽', 'Gol sevinci kalabalıkta güzel. 🙌'], tips: '🍿 Çerez' },
};

const BY_TIER: Record<PointTier, readonly string[]> = {
  evde: ['Kapı açık, çay hazır. 🏠☕', 'Beraber olunca ev daha sıcak. 🛋️'],
  disarida: ['Dışarı çıkmak iyi gelir. 🚶‍♀️✨', 'Bu etkinlik kaçmaz. 📍'],
  hareket: ['Hareket et, beraber güçlen. 💪', 'Temiz hava, iyi kafa. 🌳'],
  buyuk: ['Böyle günlerde yanında olmak her şeydir. 💛', 'Bu günü beraber hatırlayalım. 🤝'],
};

/** Hikaye gösterilmeyen sebepler (yalnızca saat ve yer). */
const NO_STORY = new Set(['cenaze', 'hasta-ziyareti']);

export function storyFor(reason: string | null | undefined): EventStory | null {
  if (!reason || NO_STORY.has(reason)) return null;
  return BY_REASON[reason] ?? { lines: BY_TIER[reasonTier(reason)], tips: null };
}

/** Kullanıcıya ve etkinliğe göre sabit başlangıç; offset dokundukça artar. */
export function pickLine(lines: readonly string[], seed: string, offset = 0): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return lines[(Math.abs(h) + offset) % lines.length];
}
