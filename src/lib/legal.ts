/**
 * Uygulama içi yasal metinler: sorumluluk reddi, kullanıcılar arası ilişkiler,
 * KVKK aydınlatma metni, gizlilik ve kullanım koşulları.
 *
 * TASLAK: Bu metinler hukuki danışmanlık değildir. Yayından önce bir hukukçuya
 * kontrol ettirilecek. Köşeli parantezli alanlar ([...]) LEGAL_CONTACT içinden gelir;
 * gerçek bilgiler yalnızca orada doldurulur. Kontrol bitince LEGAL_DRAFT = false yapılır,
 * uygulamadaki "taslak" şeridi kalkar.
 *
 * Metinler web sitesindeki gizlilik ve koşullar sayfalarıyla (web/gizlilik.html,
 * web/kosullar.html) aynı içerikte tutulur.
 */

/** true iken ekranda "taslak" şeridi görünür. */
export const LEGAL_DRAFT = true;

/** Doldurulacak bilgiler. Şirket unvanı, adres ve e-posta uydurulmaz. */
export const LEGAL_CONTACT = {
  controller: '[Ad Soyad / Şirket unvanı]',
  address: '[Adres]',
  email: '[iletisim@alanadiniz.com]',
  updatedAt: '[gg.aa.yyyy]',
} as const;

/** Metin parçası: düz paragraf ya da madde listesi. */
export type LegalBlock = string | { list: string[] };

export type LegalSection = {
  id: string;
  title: string;
  /** components/kimgeliyo/icon-data.ts içindeki çizim adı */
  icon: string;
  /** Kapalıyken görünen tek cümlelik özet */
  summary: string;
  blocks: LegalBlock[];
};

/** Sayfanın başındaki "Kısaca" kutusu. */
export const LEGAL_SUMMARY: string[] = [
  'Kim Geliyo etkinliği oluşturmana yardım eder; etkinliğin kendisi sana ve arkadaşlarına aittir.',
  'Bilgilerin Kim Geliyo? sunucularında saklanır; telefonunda yalnızca oturumunu açık tutan anahtar durur.',
  'Davet ettiğin ve katıldığın kişilerle aranızdaki her şeyden siz sorumlusunuz.',
  'Haklarını KVKK verir; bize her zaman yazabilirsin.',
];

const C = LEGAL_CONTACT;

export const LEGAL_SECTIONS: LegalSection[] = [
  {
    id: 'sorumluluk-reddi',
    title: 'Sorumluluk reddi',
    icon: 'scale',
    summary: 'Biz davetiyeyi taşırız; etkinliğin kendisinden sorumlu değiliz.',
    blocks: [
      'Kim Geliyo bir organizasyon ve davet aracıdır. Etkinlikleri biz düzenlemeyiz, etkinlik yerlerini işletmeyiz, katılanları seçmeyiz.',
      {
        list: [
          'Etkinliğin yapılıp yapılmaması, saati, yeri ve içeriği organizatöre aittir.',
          'Etkinlik yerinde yaşanan kaza, kayıp, hasar ya da anlaşmazlıktan Kim Geliyo sorumlu değildir.',
          'Uygulamadaki harita bağlantıları ve paylaşım düğmeleri seni başka uygulamalara götürür; o uygulamaların içeriği ve kuralları onlara aittir.',
          'Sosyal puan ve rozetler eğlence amaçlı göstergelerdir. Bir kişinin güvenilirliği hakkında resmi bir değerlendirme değildir, parasal değeri yoktur.',
          'Uygulama geliştirme aşamasındadır. Hatasız ve kesintisiz çalışacağını garanti etmeyiz; önemli bir etkinliği yalnızca uygulamaya bırakma.',
        ],
      },
      'Kanunun izin verdiği ölçüde, uygulamanın kullanımından doğan dolaylı zararlardan sorumluluk kabul edilmez. Kanunen sınırlandırılamayan sorumluluklar saklıdır.',
    ],
  },
  {
    id: 'kullanicilar-arasi',
    title: 'Kullanıcılar arası ilişkiler',
    icon: 'users',
    summary: 'Davet eden de gelen de kendi sözünden ve davranışından sorumludur.',
    blocks: [
      'Kim Geliyo insanları bir araya getirir; aranızdaki ilişkiye taraf olmaz.',
      {
        list: [
          'Davet ettiğin kişileri sen seçersin. Tanımadığın biriyle buluşacaksan kalabalık ve bilinen bir yer seç, yakınına haber ver.',
          'Aranızda yapılan masraf paylaşımı, borç, ödeme ya da alışverişe Kim Geliyo aracılık etmez ve bunlardan sorumlu olmaz.',
          'Yorum, mazeret ve notlarda yazdıklarından sen sorumlusun. Hakaret, taciz, tehdit ve ayrımcılık içeren içerik yasaktır.',
          'Başkasının adını, fotoğrafını, adresini ya da telefonunu izni olmadan paylaşma.',
          'Başkası adına hesap açma, başkasıymış gibi davranma.',
          '"Geliyorum" deyip gelmemek sosyal puanını etkiler. Bu bir ceza değil, arkadaşlarına verdiğin sözün göstergesidir.',
        ],
      },
      'Kurallara uymayan hesaplar uyarılabilir, kısıtlanabilir ya da kapatılabilir. Bir sorun yaşarsan bize yaz: ' + C.email,
    ],
  },
  {
    id: 'kvkk',
    title: 'KVKK aydınlatma metni',
    icon: 'shield-check',
    summary: '6698 sayılı Kanun kapsamında hangi bilgin, neden ve nasıl işleniyor.',
    blocks: [
      `Veri sorumlusu: ${C.controller}, ${C.address}. Başvuru adresi: ${C.email}`,
      'İşlenen bilgiler:',
      {
        list: [
          'Hesap: ad, kullanıcı adı ve şifre (şifre okunamayacak biçimde, özetlenerek saklanır).',
          'Profil: profil fotoğrafı, hakkında yazısı, doğum tarihi ve buna göre hesaplanan burç, profil gizlilik tercihi. Doğum tarihi ve fotoğraf isteğe bağlıdır.',
          'Etkinlikler: sebep, başlık, tarih ve saat, yer bilgisi, notlar, davetliler, yanıtlar, yoklama, yorumlar ve tepkiler.',
          'Sosyal puan, rozetler, takip ilişkileri, Premium durumu ve aylık etkinlik sayacı.',
        ],
      },
      'Amaç: hesabını açmak, etkinlik oluşturmanı ve davet etmeni sağlamak, hatırlatma göstermek, sosyal puanı hesaplamak ve uygulamanın güvenliğini korumak.',
      'Hukuki sebep: KVKK madde 5/2 (c) sözleşmenin kurulması ve ifası, (f) meşru menfaat; isteğe bağlı bilgiler için senin tercihin.',
      'Toplama yöntemi ve saklama: bilgileri uygulamaya sen girersin. Bilgilerin Kim Geliyo? sunucularında saklanır; telefonunda yalnızca oturumunu açık tutan anahtar durur. Bu yüzden telefon değiştirdiğinde ya da uygulamayı yeniden kurduğunda giriş yaparak kaldığın yerden devam edersin.',
      'Sunucu hizmet sağlayıcısı, saklama süreleri ve yurt dışına aktarım bilgileri, metin hukukçu kontrolünden geçerken buraya eklenecek.',
      'KVKK madde 11 uyarınca şu haklara sahipsin:',
      {
        list: [
          'Kişisel verinin işlenip işlenmediğini öğrenme, işlendiyse bilgi isteme',
          'İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme',
          'Yurt içinde ya da yurt dışında aktarıldığı üçüncü kişileri bilme',
          'Eksik ya da yanlışsa düzeltilmesini isteme',
          'Kanundaki şartlar çerçevesinde silinmesini ya da yok edilmesini isteme',
          'Düzeltme ve silme işlemlerinin aktarıldığı üçüncü kişilere bildirilmesini isteme',
          'Yalnızca otomatik sistemlerle yapılan analiz (ör. sosyal puan) sonucu aleyhine bir sonuca itiraz etme',
          'Kanuna aykırı işleme yüzünden zarara uğrarsan zararın giderilmesini isteme',
        ],
      },
      `Taleplerini ${C.email} adresine yazabilirsin.`,
    ],
  },
  {
    id: 'gizlilik',
    title: 'Gizlilik ve özel hayat',
    icon: 'lock',
    summary: 'Neyi kimin göreceğine sen karar verirsin.',
    blocks: [
      {
        list: [
          'Profilini gizli yapabilirsin. Gizli profilde puanın, rozetlerin, hakkında yazın ve burcun görünmez.',
          'Fotoğraflarına yalnızca profil fotoğrafı seçtiğinde, senin onayınla erişilir. Seçtiğin fotoğraf küçültülüp sunucuya yüklenir ve profilinde görünür; istediğin zaman kaldırabilirsin.',
          'Takip istekleri, davetler, yanıtlar ve yorum bildirimleri uygulamanın içinde (zil) görünür; telefonuna anlık bildirim (push) gönderilmez. Etkinlik hatırlatmaları telefonunda oluşturulur.',
          'Bir daveti WhatsApp ya da başka bir uygulamayla paylaştığında, metin senin isteğinle o uygulamaya geçer ve onun kurallarına tabidir.',
        ],
      },
      'Davetlerin arkadaşlarına ulaşsın diye etkinliklerin, takip ilişkilerin ve bildirimlerin Kim Geliyo? sunucusunda tutulur. Bir etkinliği yalnızca onu düzenleyen ve davet edilenler görür. Davet edebileceğin kişiler, takip isteğini kabul etmiş olanlardır.',
    ],
  },
  {
    id: 'kosullar',
    title: 'Kullanım koşulları',
    icon: 'file-text',
    summary: 'Uygulamayı kullanmanın kısa kuralları.',
    blocks: [
      'Kim Geliyo\'yu kullanarak bu koşulları kabul etmiş olursun.',
      {
        list: [
          'Hesabının ve şifrenin güvenliğinden sen sorumlusun. Bilgilerin sunucuda durur; uygulamayı silmek ya da telefon değiştirmek hesabını silmez.',
          'Ücretsiz planda her ay en fazla 2 etkinlik oluşturabilirsin. Başkalarının etkinliklerine katılmak her zaman ücretsizdir.',
          'Bazı etkinlik sebepleri ve özel davet kartları Kim Geliyo Premium\'a özeldir.',
          'Premium şu an açık değildir, ödeme alınmaz. Açıldığında fiyat, yenileme ve iptal koşulları burada ve Premium sayfasında yazılacaktır.',
          'Uygulamanın çalışmasını bozmaya yönelik girişimde bulunma.',
          'Özellikler değişebilir, eklenebilir ya da kaldırılabilir. Önemli değişiklikleri uygulamada duyururuz.',
        ],
      },
    ],
  },
  {
    id: 'iletisim',
    title: 'İletişim',
    icon: 'info',
    summary: 'Soru, şikâyet ve KVKK başvuruları için.',
    blocks: [`${C.controller}`, `${C.address}`, `${C.email}`, `Son güncelleme: ${C.updatedAt}`],
  },
];

/** Metinlerde kalan doldurulmamış alanlar ([...]). Yayından önce boş olmalı. */
export function unfilledPlaceholders(): string[] {
  const all = JSON.stringify([LEGAL_SUMMARY, LEGAL_SECTIONS]);
  return [...new Set(all.match(/\[[^\]"]+\]/g) ?? [])];
}
