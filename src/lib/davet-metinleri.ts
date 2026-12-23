/**
 * Paylaşılan davet metni: her etkinlik türünün kendi açılışı ve kapanışı var (Fambo onayı, 22 Ara 2026; görseller 661-664).
 * Sıra: açılış · başlık, tarih, yer · kapanış · bağlantı (tek başına son satır).
 * `{kim}` yalnızca özne olarak, eksiz kullanılır: ad boşsa "Bir arkadaşın" yazılır ve cümle bozulmaz.
 * Cenaze metni sade kalır: emoji ve "geliyor musun" yok.
 */
type DavetMetni = readonly [emoji: string, acilis: string, kapanis: string];

export const DAVET_METINLERI: Readonly<Record<string, DavetMetni>> = {
  'dogum-gunu': ['🎂', 'Pasta dilimlenecek, bir dilimi senin!', '{kim} dilek anında seni yanında istiyor. Geliyor musun?'],
  'aksam-yemegi': ['🍽️', 'Sofrada bir sandalye boş, o da senin.', '{kim} seni sofraya bekliyor. Geliyor musun?'],
  'kahve': ['☕', 'Kırk yıllık hatır, bir fincanla başlar.', '{kim} seni kahveye çağırıyor. Sade mi, orta mı, şekerli mi?'],
  'kahvalti': ['🥐', 'Çayın demi, sohbetin tadı seninle tamam.', '{kim} sofraya seni de yazdı. Geliyor musun?'],
  'hali-saha': ['⚽', 'Kadro kuruluyor, formanın numarasını sen seç!', '{kim} takımı topluyor. Sahada mısın?'],
  'konser': ['🎤', 'Nakarat tek başına söylenmez!', '{kim} seni de çağırıyor. Sesin hazır mı?'],
  'sohbet': ['💬', 'Anlatacak çok şey var, mesajlara sığmaz.', '{kim} lafı sana sakladı. Geliyor musun?'],
  'ozledim': ['💛', 'Özledim demek yetmiyor, görüşelim artık.', '{kim} seni görmek istiyor. Geliyor musun?'],
  'ev-misafirligi': ['🏠', 'Kapı açık, terliğin hazır.', '{kim} seni misafir etmek istiyor. Geliyor musun?'],
  'bebek-ziyareti': ['👶', 'Minik ev sahibi ziyaretçi kabulüne başladı!', '{kim} seni de bekliyor. Geliyor musun?'],
  'aile-ziyareti': ['👨‍👩‍👧', 'Aile bir araya geliyor, fotoğrafta yerin boş kalmasın.', '{kim} seni de bekliyor. Geliyor musun?'],
  'dugun': ['💍', 'İki kalp, bir “evet” ve en güzel şahitler: sevdiklerimiz.', '{kim} bu mutlu günde seni yanında istiyor. Geliyor musun?'],
  'nisan': ['💐', 'Yüzükler takılıyor, kurdele kesiliyor!', '{kim} bu güzel anda seni yanında istiyor. Geliyor musun?'],
  'kina': ['🌺', 'Kına yakılacak, türküler söylenecek, avuçlara dilek saklanacak.', '{kim} seni kına gecesine bekliyor. Geliyor musun?'],
  'sunnet': ['👑', 'Pelerin hazır, asa hazır. Küçük beyimiz maşallah bekliyor!', '{kim} bu mutlu günde seni bekliyor. Geliyor musun?'],
  'askerlik': ['🎖️', 'En büyük asker bizim asker! Omuz omuza uğurluyoruz.', '{kim} seni de yanında istiyor. Geliyor musun?'],
  'hasta-ziyareti': ['🌷', 'Bir güler yüz, bazen en iyi ilaçtır.', '{kim} geçmiş olsun demeye seni de bekliyor. Gelebilir misin?'],
  'hayirli-olsun': ['🔑', 'Yeni ev, yeni anılar. İlk misafirlerden biri sen ol!', '{kim} hayırlı olsun demeye seni de bekliyor. Geliyor musun?'],
  'mezuniyet': ['🎓', 'Sınavlar bitti, kepler havaya!', '{kim} bu gururu seninle paylaşmak istiyor. Geliyor musun?'],
  'sinema': ['🎬', 'Işıklar sönmeden koltuğunu kap!', '{kim} yanındaki koltukta seni istiyor. Mısır tuzlu mu, tatlı mı?'],
  'piknik': ['🧺', 'Örtü çimene, dertler ağacın arkasına!', '{kim} örtüde sana da yer açtı. Geliyor musun?'],
  'kamp': ['🏕️', 'Tavanımız yıldız, alarmımız kuş sesi.', '{kim} seni ateşin başına bekliyor. Geliyor musun?'],
  'tatil': ['🏖️', 'Bavulu kapat, gerisini yolda düşünürüz.', '{kim} yola seninle çıkmak istiyor. Var mısın?'],
  'tiyatro': ['🎭', 'Üçüncü zil çalmadan yerini al!', '{kim} perde açılırken seni yanında istiyor. Geliyor musun?'],
  'mangal': ['🔥', 'Közün başında bir maşa eksik, o da sende!', '{kim} seni mangala bekliyor. Geliyor musun?'],
  'alisveris': ['🛍️', '“Sadece bakıp çıkacağız” diyoruz, sakın inanma!', '{kim} senin zevkine güveniyor. Geliyor musun?'],
  'mac-izleme': ['📺', 'Maç ekranda, gol sesi bizde!', '{kim} tribünde sana yer ayırdı. Atkını kapıp geliyor musun?'],
  'oyun-gecesi': ['🎲', 'Zarlar atılacak, dostluklar sınanacak!', '{kim} seni masaya çağırıyor. Cesaretin var mı?'],
  'spor': ['🏃', 'Ayakkabını bağla, bahaneni evde bırak!', '{kim} başlangıç çizgisinde seni bekliyor. Geliyor musun?'],
  'ders': ['📚', 'Notlar birleşsin, sınav bizden korksun!', '{kim} masada sana yer açtı. Geliyor musun?'],
  'iftar': ['🌙', 'Ezanla açılan sofrada senin de yerin var.', '{kim} seni iftara bekliyor. Geliyor musun?'],
  'bayramlasma': ['🤝', 'Bayram, sevdiklerin kapıyı çalınca bayram.', '{kim} seni bayramlaşmaya bekliyor. Geliyor musun?'],
  'ugurlama': ['✈️', 'Yolcuya en güzel hediye, yanında bir dost yüzü.', '{kim} seni de bekliyor. Geliyor musun?'],
  'parti': ['🎉', 'Müzik açılıyor, pist seni soruyor!', '{kim} seni partiye bekliyor. Geliyor musun?'],
  'okey-partisi': ['🀄', 'Taşlar diziliyor, okey kimde belli olsun!', '{kim} ıstakanı ayırdı. Masada mısın?'],
  'monopoly': ['🎩', 'Arsalar satışta, dostluk kiralık değil!', '{kim} zarı sana bırakıyor. Oyunda mısın?'],
  'gaming': ['🎮', 'Oyun yükleniyor, takımda bir kişilik yer var!', '{kim} takıma seni yazdı. Var mısın?'],
  'date': ['❤️', 'Takvimde küçük bir kalp var, yanında senin adın.', '{kim} seninle buluşmak istiyor. Ne dersin?'],
  'yastik-partisi': ['🛏️', 'Pijamanı giy, en sağlam yastığını kap!', '{kim} seni yastık savaşına çağırıyor. Geliyor musun?'],
  'toplanti': ['💼', 'Kısa konuşalım, çok iş çıkaralım.', '{kim} seni toplantıya bekliyor. Katılıyor musun?'],
  'diger': ['✨', 'Güzel bir plan var, içinde sen de varsın.', '{kim} seni bekliyor. Geliyor musun?'],
  'cenaze': ['', 'Başımız sağ olsun.', '{kim} bu bilgiyi seninle paylaşmak istedi.'],
};

export type DavetBilgisi = {
  /** Etkinlik türü (event-reasons.ts anahtarı); bilinmiyorsa "diger" metni */
  tur?: string | null;
  kim: string;
  baslik: string;
  tarih: string;
  yer?: string;
  baglanti?: string;
  /** Kapanmış etkinlik: davet cümlesi yerine bilgi cümlesi yazılır */
  bitti?: boolean;
};

const BITEN_ACILIS = 'Bu etkinlik tamamlandı.';
const BITEN_KAPANIS = '{kim} ayrıntıları seninle paylaştı.';

export function etkinlikDavetMetni({ tur, kim, baslik, tarih, yer, baglanti, bitti }: DavetBilgisi): string {
  const [emoji, davetAcilis, davetKapanis] = DAVET_METINLERI[tur ?? ''] ?? DAVET_METINLERI.diger;
  // Cenaze metninde davet yok, bitince de aynı kalır.
  const [acilis, kapanis] = bitti && tur !== 'cenaze' ? [BITEN_ACILIS, BITEN_KAPANIS] : [davetAcilis, davetKapanis];
  const t = (s?: string) => (s ?? '').trim();
  // Emojisiz tür (cenaze): tarih ve yer de simgesiz yazılır.
  const simge = (s: string) => (emoji ? `${s} ` : '');
  const bilgi = [t(baslik), t(tarih) && `${simge('📅')}${t(tarih)}`, t(yer) && `${simge('📍')}${t(yer)}`].filter(Boolean).join('\n');
  const son = [kapanis.replace('{kim}', () => t(kim) || 'Bir arkadaşın'), t(baglanti)].filter(Boolean).join('\n');
  return [[emoji, acilis].filter(Boolean).join(' '), bilgi, son].filter(Boolean).join('\n\n');
}
