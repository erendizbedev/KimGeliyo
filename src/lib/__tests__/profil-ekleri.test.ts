import { describe, expect, it } from '@jest/globals';

import { normalizeCity, normalizeFavoriteReasons, toggleFavoriteReason } from '@/lib/profil-ekleri';

describe('normalizeCity (9.11)', () => {
  it('boş ya da yanlış türde null', () => {
    expect(normalizeCity(undefined)).toBeNull();
    expect(normalizeCity(null)).toBeNull();
    expect(normalizeCity('   ')).toBeNull();
    expect(normalizeCity(42)).toBeNull();
  });
  it('boşlukları sadeleştirir ve 40 karakterde keser', () => {
    expect(normalizeCity('  Bursa  ')).toBe('Bursa');
    expect(normalizeCity('Kahraman   Maraş')).toBe('Kahraman Maraş');
    expect(normalizeCity('a'.repeat(50))).toHaveLength(40);
  });
});

describe('normalizeFavoriteReasons (9.13)', () => {
  it('bilinmeyeni ve tekrarı atar, en çok 3', () => {
    expect(normalizeFavoriteReasons(undefined)).toEqual([]);
    expect(normalizeFavoriteReasons(['hali-saha', 'yok-boyle', 'hali-saha', 'kahve', 'sinema', 'konser'])).toEqual(['hali-saha', 'kahve', 'sinema']);
  });
});

describe('toggleFavoriteReason', () => {
  it('ekler, çıkarır, sınırda değiştirmez', () => {
    expect(toggleFavoriteReason([], 'kahve')).toEqual(['kahve']);
    expect(toggleFavoriteReason(['kahve'], 'kahve')).toEqual([]);
    expect(toggleFavoriteReason(['a', 'b', 'c'], 'd')).toEqual(['a', 'b', 'c']);
  });
});
