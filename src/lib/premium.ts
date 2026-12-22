/**
 * Kim Geliyo Premium: plan fiyatları, özellik listesi ve ödeme bağlantı noktası.
 * Fiyatlar yer tutucudur; değiştirmek için yalnızca PREMIUM_PRICES'ı düzenle.
 */

/** Fiyatlar (TL). Tek değiştirilecek yer burası. */
export const PREMIUM_PRICES = {
  monthly: 49.99,
  yearly: 399.99,
} as const;

export type PlanId = keyof typeof PREMIUM_PRICES;

export type PremiumPlan = {
  id: PlanId;
  title: string;
  price: number;
  period: string;
  /** Ödeme sağlayıcısındaki ürün kimliği (bağlanınca kullanılacak). */
  productId: string;
};

export const PREMIUM_PLANS: PremiumPlan[] = [
  { id: 'monthly', title: 'Aylık', price: PREMIUM_PRICES.monthly, period: 'ay', productId: 'kimgeliyo_premium_aylik' },
  { id: 'yearly', title: 'Yıllık', price: PREMIUM_PRICES.yearly, period: 'yıl', productId: 'kimgeliyo_premium_yillik' },
];

export const PREMIUM_FEATURES: { title: string; text: string }[] = [
  // metin Doktor onayı bekliyor
  { title: 'Her türden ayda 5 etkinlik', text: 'Ücretsizde ayda 2 buluşma kurulur; Premium\'da her türden ayda 5 etkinlik. Kalabalık aile sofrası da olur, sınıf buluşması da.' },
  { title: 'Özel sebepler ve davet kartları', text: 'Yastık partisi gibi kilitli sebepler açılır. Her davetliye adının yazdığı özel tasarım bir kart gider.' },
  { title: 'Sana özel burç, rozet ve tema', text: 'Profilin seni anlatsın. Özel burç simgeleri, rozetler ve temalarla arkadaşların seni hemen tanısın.' },
  { title: 'Gelişmiş sosyal puan geçmişi', text: 'Kime sözünü tuttun, kim sana geldi? Puanının nasıl değiştiğini ay ay, buluşma buluşma gör.' },
  { title: 'Tekrarlayan etkinlikler', text: 'Her hafta halı saha, her ay kuzenler buluşması. Bir kere kur, Kim Geliyo her seferinde hatırlatsın.' },
];

/** 1234.5 -> "₺1.234,50" */
export function formatTry(amount: number): string {
  const [int, dec] = amount.toFixed(2).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `₺${grouped},${dec}`;
}

/** Yıllık planın aylık karşılığı. */
export function yearlyPerMonth(prices: { yearly: number } = PREMIUM_PRICES): number {
  return Math.round((prices.yearly / 12) * 100) / 100;
}

/** Yıllık plan, 12 aylık ödemeye göre yüzde kaç tasarruf (tam sayı). */
export function yearlySavingsPercent(prices: { monthly: number; yearly: number } = PREMIUM_PRICES): number {
  const full = prices.monthly * 12;
  if (full <= 0 || prices.yearly >= full) return 0;
  return Math.floor(((full - prices.yearly) / full) * 100);
}

export type PurchaseResult = { status: 'success' } | { status: 'cancelled' } | { status: 'not_available'; message: string };

/** Ödeme sağlayıcısı (Google Play Faturalandırma vb.) bu arayüzle bağlanacak. */
export interface PaymentProvider {
  purchase(plan: PremiumPlan): Promise<PurchaseResult>;
}

export const COMING_SOON_MESSAGE = 'Premium çok yakında açılacak. Ödeme şu an kapalı, senden ücret alınmadı.';

/** Şimdilik gerçek ödeme yok: her deneme "yakında" döner. */
export const comingSoonProvider: PaymentProvider = {
  async purchase() {
    return { status: 'not_available', message: COMING_SOON_MESSAGE };
  },
};

let provider: PaymentProvider = comingSoonProvider;

/** Ödeme sağlayıcısı hazır olduğunda burada değiştirilir. */
export function setPaymentProvider(next: PaymentProvider) {
  provider = next;
}

export function startPremiumPurchase(plan: PremiumPlan): Promise<PurchaseResult> {
  return provider.purchase(plan);
}
