import { describe, expect, it } from '@jest/globals';

import { DAVET_INDIRME_ADRESI, davetMetni } from '@/lib/davet';
import { inviteMessage } from '@/lib/kimgeliyo-service';
import {
  metindekiBaglanti,
  bekleyenYoluAl,
  etkinlikBaglantisi,
  profilBaglantisi,
  sistemAdresiniYonlendir,
  uygulamaAcikAyarla,
  uygulamaYolu,
} from '@/lib/paylasim-baglantisi';

describe('Paylaşım bağlantısı', () => {
  it('kopyalanan bağlantı başlıktaki ya da yerdeki değil, etkinliğin kendi bağlantısı', () => {
    const link = etkinlikBaglantisi('42');
    const ev = { reason: 'kahve', title: 'Bak https://ornek.com/a', location: { name: 'https://harita.ornek/b', address: '' } };
    expect(metindekiBaglanti(inviteMessage(ev, 'Ali', '12 Aralık', link))).toBe(link);
    expect(metindekiBaglanti(inviteMessage({ ...ev, closedAt: '2026-12-20T10:00:00.000Z' }, 'Ali', '12 Aralık', link))).toBe(link);
    expect(metindekiBaglanti('bağlantı yok')).toBeNull();
  });

  it('etkinlik ve profil bağlantısı kurar', () => {
    expect(etkinlikBaglantisi('abc-123')).toBe('https://kimgeliyo.com/e/abc-123');
    expect(profilBaglantisi('u_9')).toBe('https://kimgeliyo.com/u/u_9');
    expect(etkinlikBaglantisi('a b')).toBe('https://kimgeliyo.com/e/a%20b');
  });

  it('kurulan bağlantı geri çözülür', () => {
    expect(uygulamaYolu(etkinlikBaglantisi('abc-123'))).toBe('/etkinlik/abc-123');
    expect(uygulamaYolu(profilBaglantisi('u_9'))).toBe('/kisi/u_9');
  });

  it('site, www, uygulama şeması ve yalın yol kabul edilir; sorgu ve sondaki / atılır', () => {
    expect(uygulamaYolu('https://www.kimgeliyo.com/e/42/')).toBe('/etkinlik/42');
    expect(uygulamaYolu('https://KIMGELIYO.com/e/42?utm=wa#x')).toBe('/etkinlik/42');
    expect(uygulamaYolu('kimgeliyo://e/42')).toBe('/etkinlik/42');
    expect(uygulamaYolu('kimgeliyo://u/7')).toBe('/kisi/7');
    expect(uygulamaYolu('/e/42')).toBe('/etkinlik/42');
  });

  it('başka site, başka yol, boş veya garip kimlik null', () => {
    expect(uygulamaYolu('https://evil.com/e/42')).toBeNull();
    expect(uygulamaYolu('https://kimgeliyo.com.evil.com/e/42')).toBeNull();
    expect(uygulamaYolu('https://kimgeliyo.com/')).toBeNull();
    expect(uygulamaYolu('https://kimgeliyo.com/e/')).toBeNull();
    expect(uygulamaYolu('https://kimgeliyo.com/e/1/2')).toBeNull();
    expect(uygulamaYolu('https://kimgeliyo.com/e/..%2Fayarlar')).toBeNull();
    expect(uygulamaYolu('https://kimgeliyo.com/e/%E0%A4%A')).toBeNull();
    expect(uygulamaYolu('/etkinlik/42')).toBeNull();
    expect(uygulamaYolu('')).toBeNull();
  });

  it('giriş yokken bağlantı bekletilir, girişliyken bekletilmez; diğer adresler aynen geçer', () => {
    bekleyenYoluAl();
    uygulamaAcikAyarla(false);
    expect(sistemAdresiniYonlendir('https://kimgeliyo.com/e/42')).toBe('/etkinlik/42');
    expect(bekleyenYoluAl()).toBe('/etkinlik/42');
    expect(bekleyenYoluAl()).toBeNull();

    uygulamaAcikAyarla(true);
    expect(sistemAdresiniYonlendir('https://kimgeliyo.com/u/7')).toBe('/kisi/7');
    expect(bekleyenYoluAl()).toBeNull();

    expect(sistemAdresiniYonlendir('kimgeliyo://bildirimler')).toBe('kimgeliyo://bildirimler');
    uygulamaAcikAyarla(false);
  });

  it('etkinlik davet metni bağlantıyı taşır, arkadaş daveti profil bağlantısını', () => {
    const m = inviteMessage({ title: 'Halı saha', location: null }, 'Fambo', '12 Aralık', etkinlikBaglantisi('42'));
    expect(m.split('\n').pop()).toBe('https://kimgeliyo.com/e/42');
    expect(inviteMessage({ title: 'X', location: null }, 'F', 'Y')).not.toContain('https://');
    expect(davetMetni('fambo', profilBaglantisi('7'))).toContain('Uygulamayı indir: https://kimgeliyo.com/u/7 ');
    expect(davetMetni()).toContain(DAVET_INDIRME_ADRESI);
  });
});
