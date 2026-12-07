import { describe, expect, it } from '@jest/globals';

import { AuthError } from '@/lib/auth-service';
import { authErrorMessage, errorToMessage, isNetworkError, NETWORK_ERROR_MESSAGE } from '@/lib/errors';

describe('authErrorMessage', () => {
  it('boş hatada boş metin döner', () => {
    expect(authErrorMessage(null)).toBe('');
  });

  it('ağ hatalarını tanır', () => {
    expect(authErrorMessage({ message: 'TypeError: Network request failed' })).toBe(NETWORK_ERROR_MESSAGE);
    expect(authErrorMessage({ message: 'Failed to fetch' })).toBe(NETWORK_ERROR_MESSAGE);
  });

  it('yerel hesap hatalarını çevirir', () => {
    expect(authErrorMessage(new AuthError('invalid_credentials'))).toBe('Kullanıcı adı veya şifre hatalı.');
    expect(authErrorMessage(new AuthError('username_taken'))).toBe('Bu kullanıcı adı alınmış. Başka bir tane dene.');
    expect(authErrorMessage(new AuthError('weak_password'))).toBe('Şifre en az 8 karakter olmalı.');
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
