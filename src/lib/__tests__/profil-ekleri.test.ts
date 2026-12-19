import { describe, expect, it } from '@jest/globals';

import { CITY_MAX, ekDegisiklikleri, FAVORI_MAX, normalizeCity, parseFavoriler, toggleFavori } from '@/lib/profil-ekleri';

describe('profil ekleri', () => {
  it('şehri sadeleştirir', () => {
    expect(normalizeCity('  Bursa  ')).toBe('Bursa');
    expect(normalizeCity('Kadıköy   İstanbul')).toBe('Kadıköy İstanbul');
    expect(normalizeCity(null)).toBe('');
    expect(CITY_MAX).toBe(40);
  });

  it('favorileri ayıklar: geçerli, tekrarsız, en çok 3', () => {
    expect(parseFavoriler(['kahve', 'yok', 'kahve', 5, 'sinema', 'piknik', 'parti'])).toEqual(['kahve', 'sinema', 'piknik']);
    expect(parseFavoriler(undefined)).toEqual([]);
    expect(parseFavoriler('kahve')).toEqual([]);
  });

  it('seçimi açıp kapatır, 3 doluyken eklemez', () => {
    let l = toggleFavori([], 'kahve');
    l = toggleFavori(l, 'sinema');
    l = toggleFavori(l, 'piknik');
    expect(l).toEqual(['kahve', 'sinema', 'piknik']);
    expect(toggleFavori(l, 'parti')).toEqual(l);
    expect(toggleFavori(l, 'sinema')).toEqual(['kahve', 'piknik']);
    expect(toggleFavori([], 'olmayan')).toEqual([]);
    expect(FAVORI_MAX).toBe(3);
  });

  it('yalnızca değişen alanları verir', () => {
    const once = { city: 'Bursa', favorite_reasons: ['kahve'] };
    expect(ekDegisiklikleri(once, { city: ' Bursa ', favorite_reasons: ['kahve'] })).toEqual({});
    expect(ekDegisiklikleri(once, { city: '', favorite_reasons: ['kahve'] })).toEqual({ city: null });
    expect(ekDegisiklikleri(once, { city: 'Bursa', favorite_reasons: [] })).toEqual({ favorite_reasons: [] });
    expect(ekDegisiklikleri({ city: null, favorite_reasons: [] }, { city: 'İzmir', favorite_reasons: ['sinema', 'kahve'] })).toEqual({
      city: 'İzmir',
      favorite_reasons: ['sinema', 'kahve'],
    });
  });
});
