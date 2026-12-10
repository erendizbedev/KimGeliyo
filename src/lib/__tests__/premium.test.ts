import { describe, expect, it } from '@jest/globals';

import {
  COMING_SOON_MESSAGE,
  PREMIUM_FEATURES,
  PREMIUM_PLANS,
  PREMIUM_PRICES,
  comingSoonProvider,
  formatTry,
  setPaymentProvider,
  startPremiumPurchase,
  yearlyPerMonth,
  yearlySavingsPercent,
} from '../premium';

describe('premium', () => {
  it('planlar fiyatları tek sabitten alır', () => {
    expect(PREMIUM_PLANS.map((p) => p.id)).toEqual(['monthly', 'yearly']);
    for (const p of PREMIUM_PLANS) expect(p.price).toBe(PREMIUM_PRICES[p.id]);
  });

  it('TL biçimi Türkçe', () => {
    expect(formatTry(49.99)).toBe('₺49,99');
    expect(formatTry(399.99)).toBe('₺399,99');
    expect(formatTry(1234.5)).toBe('₺1.234,50');
  });

  it('yıllık aylık karşılık ve tasarruf', () => {
    expect(yearlyPerMonth({ yearly: 399.99 })).toBe(33.33);
    expect(yearlySavingsPercent({ monthly: 49.99, yearly: 399.99 })).toBe(33);
    expect(yearlySavingsPercent({ monthly: 10, yearly: 200 })).toBe(0);
  });

  it('özellikler yalnızca planlananlar; sponsorluk/komisyon yok', () => {
    expect(PREMIUM_FEATURES.map((f) => f.title)).toEqual([
      'Sınırsız etkinlik ve davetli',
      'Özel sebepler ve davet kartları',
      'Sana özel burç, rozet ve tema',
      'Gelişmiş sosyal puan geçmişi',
      'Tekrarlayan etkinlikler',
    ]);
    const all = JSON.stringify(PREMIUM_FEATURES).toLocaleLowerCase('tr');
    expect(all).not.toMatch(/sponsor|komisyon|değişebilir/);
  });

  it('gerçek ödeme yok: yakında mesajı döner', async () => {
    await expect(startPremiumPurchase(PREMIUM_PLANS[0])).resolves.toEqual({
      status: 'not_available',
      message: COMING_SOON_MESSAGE,
    });
  });

  it('ödeme sağlayıcısı değiştirilebilir', async () => {
    setPaymentProvider({ purchase: async () => ({ status: 'success' }) });
    await expect(startPremiumPurchase(PREMIUM_PLANS[1])).resolves.toEqual({ status: 'success' });
    setPaymentProvider(comingSoonProvider);
  });
});
