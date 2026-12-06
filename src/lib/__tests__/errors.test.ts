import { describe, expect, it } from '@jest/globals';

import { authErrorMessage, errorToMessage, isNetworkError, NETWORK_ERROR_MESSAGE } from '@/lib/errors';

describe('authErrorMessage', () => {
  it('boş hatada boş metin döner', () => {
    expect(authErrorMessage(null)).toBe('');
  });

  it('ağ hatalarını tanır', () => {
    expect(authErrorMessage({ message: 'TypeError: Network request failed' })).toBe(NETWORK_ERROR_MESSAGE);
    expect(authErrorMessage({ message: 'Failed to fetch' })).toBe(NETWORK_ERROR_MESSAGE);
    expect(authErrorMessage({ name: 'AuthRetryableFetchError', message: '{}' })).toBe(NETWORK_ERROR_MESSAGE);
  });

  it('hatalı giriş bilgisini çevirir', () => {
    expect(authErrorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe(
      'E-posta veya şifre hatalı.',
    );
  });

  it('geçersiz e-postayı kod hatası sanmaz', () => {
    expect(authErrorMessage({ code: 'email_address_invalid', message: 'Email address "x" is invalid' })).toBe(
      'Geçerli bir e-posta adresi yaz.',
    );
  });

  it('süresi dolmuş kodu çevirir', () => {
    expect(authErrorMessage({ code: 'otp_expired', message: 'Token has expired or is invalid' })).toBe(
      'Kod hatalı ya da süresi dolmuş.',
    );
  });

  it('alınmış kullanıcı adını çevirir', () => {
    expect(authErrorMessage({ code: '23505', message: 'duplicate key value violates unique constraint' })).toBe(
      'Bu kullanıcı adı alınmış. Başka bir tane dene.',
    );
  });

  it('hız sınırını çevirir', () => {
    expect(authErrorMessage({ code: 'over_email_send_rate_limit', message: 'x' })).toBe(
      'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.',
    );
  });

  it('bilinmeyen hatada mesajı korur', () => {
    expect(authErrorMessage({ message: 'Başka bir şey' })).toBe('Başka bir şey');
    expect(authErrorMessage({ message: '' })).toBe('Bir hata oluştu.');
  });
});

describe('errorToMessage', () => {
  it('Error nesnesini çevirir', () => {
    expect(errorToMessage(new TypeError('Network request failed'))).toBe(NETWORK_ERROR_MESSAGE);
  });
  it('bilinmeyen değerde yedek metni döner', () => {
    expect(errorToMessage(undefined, 'Yedek')).toBe('Yedek');
    expect(errorToMessage(42, 'Yedek')).toBe('Yedek');
  });
});

describe('isNetworkError', () => {
  it('normal hatayı ağ hatası saymaz', () => {
    expect(isNetworkError({ message: 'Invalid login credentials' })).toBe(false);
  });
});
