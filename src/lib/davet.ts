/**
 * Arkadaş daveti metni (Arkadaşlar boş ekranı, tasarım 33).
 * Giriş yapılmışsa davet kişinin profil bağlantısını (https://kimgeliyo.com/u/<id>, paylasim-baglantisi.ts)
 * taşır: uygulama yüklüyse profil açılır, değilse site indirme bölümüne gönderir.
 * DAVET_INDIRME_ADRESI: web/index.html içindeki "indir" bölümü (kullanıcı kimliği yoksa).
 */
export const DAVET_INDIRME_ADRESI = 'https://kimgeliyo.com/#indir';

/** Kullanıcı adının başındaki @ ve boşlukları atar; boşsa null. */
function temizKullaniciAdi(username: string | null | undefined): string | null {
  const u = (username ?? '').trim().replace(/^@+/, '').trim();
  return u ? u : null;
}

/** Paylaşılacak davet metni; kullanıcı adı varsa sona "Kullanıcı adım: @ad" eklenir. */
export function davetMetni(username?: string | null, adres: string = DAVET_INDIRME_ADRESI): string {
  const temel = `KimGeliyo?'da etkinlikleri birlikte planlayalım. Uygulamayı indir: ${adres}`;
  const ad = temizKullaniciAdi(username);
  return ad ? `${temel} Kullanıcı adım: @${ad}` : temel;
}

/** WhatsApp ve Telegram uygulama adresleri (metin kodlanmış). */
export function davetAdresleri(metin: string): { whatsapp: string; telegram: string } {
  const t = encodeURIComponent(metin);
  return { whatsapp: `whatsapp://send?text=${t}`, telegram: `tg://msg?text=${t}` };
}
