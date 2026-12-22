import { describe, expect, it } from '@jest/globals';

import { AuthError } from '@/lib/auth-service';
import {
  authErrorMessage,
  errorToMessage,
  GENERIC_ERROR_MESSAGE,
  isNetworkError,
  NETWORK_ERROR_MESSAGE,
} from '@/lib/errors';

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
    expect(authErrorMessage(new AuthError('weak_password'))).toBe('Şifre 8-128 karakter olmalı.');
  });

  it('bilinmeyen hatanın iç metnini göstermez', () => {
    expect(authErrorMessage({ message: '/data/user/0/com.kimgeliyo.app/files: EACCES' })).toBe(GENERIC_ERROR_MESSAGE);
    expect(authErrorMessage({ message: '' })).toBe(GENERIC_ERROR_MESSAGE);
  });

  it('çok fazla deneme hatasında kalan süreyi yazar', () => {
    expect(authErrorMessage(new AuthError('too_many_attempts', undefined, 29_100))).toBe(
      'Çok fazla hatalı deneme. 30 saniye sonra tekrar dene.',
    );
    expect(authErrorMessage(new AuthError('too_many_attempts', undefined, 61_000))).toBe(
      'Çok fazla hatalı deneme. 2 dakika sonra tekrar dene.',
    );
  });

  it('çok sık işlem (429): bir saati aşan bekleme saat olarak yazılır', () => {
    expect(authErrorMessage({ code: 'too_many_requests', retryAfterMs: 59 * 60_000 })).toBe('Çok sık denedin. 59 dakika sonra tekrar dene.');
    expect(authErrorMessage({ code: 'too_many_requests', retryAfterMs: 60 * 60_000 })).toBe('Çok sık denedin. 1 saat sonra tekrar dene.');
    expect(authErrorMessage({ code: 'too_many_requests', retryAfterMs: 24 * 3_600_000 })).toBe('Çok sık denedin. 24 saat sonra tekrar dene.');
  });
});

describe('errorToMessage', () => {
  it('Error nesnesini çevirir', () => {
    expect(errorToMessage(new TypeError('Network request failed'))).toBe(NETWORK_ERROR_MESSAGE);
  });
  it('bilinmeyen değerde yedek metni döner', () => {
    expect(errorToMessage(undefined, 'Yedek')).toBe('Yedek');
    expect(errorToMessage(42, 'Yedek')).toBe('Yedek');
    expect(errorToMessage(new Error('iç hata'), 'Yedek')).toBe('Yedek');
    expect(errorToMessage(new AuthError('missing_name'), 'Yedek')).toBe('Adını yaz.');
  });
});

describe('isNetworkError', () => {
  it('normal hatayı ağ hatası saymaz', () => {
    expect(isNetworkError({ message: 'Invalid login credentials' })).toBe(false);
  });
});

describe('sınır hataları (9.18)', () => {
  it('tür/ay sınırı: sebep adı ve sayı yazılır', () => {
    expect(authErrorMessage({ code: 'type_month_limit_reached', limit: 5, reason: 'hali-saha' })).toBe(
      'Bu ay Halı saha için 5 etkinlik sınırına ulaştın. Sonraki ay yine kurabilirsin.',
    );
    expect(authErrorMessage({ code: 'type_month_limit_reached' })).toBe(
      'Bu ay bu tür için 5 etkinlik sınırına ulaştın. Sonraki ay yine kurabilirsin.',
    );
  });
  it('açık etkinlik tavanı ve günlük davet sınırı', () => {
    expect(authErrorMessage({ code: 'open_event_cap_reached', limit: 20 })).toContain('Aynı anda en çok 20 açık etkinliğin olabilir.');
    expect(authErrorMessage({ code: 'daily_invite_limit_reached', limit: 50 })).toBe(
      'Bugün en çok 50 kişiyi davet edebilirsin. Yarın yeniden dene.',
    );
  });
});
