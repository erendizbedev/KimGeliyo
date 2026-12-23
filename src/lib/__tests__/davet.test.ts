import { describe, expect, it } from '@jest/globals';

import { DAVET_INDIRME_ADRESI, davetAdresleri, davetMetni } from '@/lib/davet';

describe('Arkadaş daveti', () => {
  it('kullanıcı adı yoksa yalnızca indirme bağlantısı', () => {
    const beklenen = `KimGeliyo?'da etkinlikleri birlikte planlayalım. Uygulamayı indir: ${DAVET_INDIRME_ADRESI}`;
    expect(davetMetni()).toBe(beklenen);
    expect(davetMetni(null)).toBe(beklenen);
    expect(davetMetni('  ')).toBe(beklenen);
    expect(davetMetni('@')).toBe(beklenen);
  });

  it('kullanıcı adı varsa sona eklenir, @ tekrarlanmaz', () => {
    expect(davetMetni('fambo')).toBe(
      `KimGeliyo?'da etkinlikleri birlikte planlayalım. Uygulamayı indir: ${DAVET_INDIRME_ADRESI} Kullanıcı adım: @fambo`,
    );
    expect(davetMetni(' @fambo ')).toMatch(/ Kullanıcı adım: @fambo$/);
  });

  it('indirme adresi sitenin indir bölümü', () => {
    expect(DAVET_INDIRME_ADRESI).toBe('https://kimgeliyo.com/#indir');
  });

  it('WhatsApp ve Telegram adresleri metni kodlar', () => {
    const m = davetMetni('fambo');
    const a = davetAdresleri(m);
    expect(a.whatsapp).toBe(`whatsapp://send?text=${encodeURIComponent(m)}`);
    expect(a.telegram).toBe(`tg://msg?text=${encodeURIComponent(m)}`);
    expect(decodeURIComponent(a.telegram.slice('tg://msg?text='.length))).toBe(m);
  });
});
