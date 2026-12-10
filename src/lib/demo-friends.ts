/**
 * Deneme hesabı (fambo) için hazır gelen 25 demo arkadaş.
 * Profil resimleri uygulama içinde SVG olarak çizilir (dosya yok, telif yok, APK büyümez).
 */
export type AvatarLook = {
  /** Arka plan rengi */ bg: string;
  /** Ten rengi */ skin: string;
  /** Saç rengi */ hair: string;
  /** Saç şekli */ hairStyle: 'short' | 'long' | 'bun' | 'curly' | 'bald' | 'side' | 'cap';
  /** Kıyafet rengi */ shirt: string;
  glasses?: boolean;
  beard?: boolean;
  mustache?: boolean;
};

export type Friend = {
  id: string;
  full_name: string;
  username: string;
  city: string;
  avatar: AvatarLook;
  /** Doğum tarihi "YYYY-AA-GG" (burç bundan hesaplanır). */
  birth_date?: string | null;
};

/** Demo arkadaşların örnek doğum tarihleri (sırası ROWS ile aynı; 12 burcun hepsi var). */
const BIRTH_DATES = [
  '1994-04-02', // Koç
  '1990-05-11', // Boğa
  '1996-06-03', // İkizler
  '1993-07-08', // Yengeç
  '1995-08-15', // Aslan
  '1992-09-01', // Başak
  '1997-10-10', // Terazi
  '1991-11-05', // Akrep
  '1998-12-12', // Yay
  '1989-01-07', // Oğlak
  '1994-02-02', // Kova
  '1996-03-09', // Balık
  '1999-03-28', // Koç
  '1988-05-02', // Boğa
  '1995-06-17', // İkizler
  '1997-07-01', // Yengeç
  '2000-07-30', // Aslan
  '1985-09-14', // Başak
  '1998-10-01', // Terazi
  '1993-11-12', // Akrep
  '2001-12-01', // Yay
  '1996-01-15', // Oğlak
  '1992-02-11', // Kova
  '1990-02-25', // Balık
  '1999-08-28', // Başak
] as const;

const S = ['#F5D0B0', '#E8B48F', '#D19A6E', '#B07A50', '#8A5A3C'];
const H = { black: '#1E1A17', brown: '#5A3825', chestnut: '#7B4A2A', blond: '#D9B36A', red: '#A4472A', grey: '#9E9A94' };
const BG = ['#F2B705', '#2E6F95', '#C8553D', '#3E8E5E', '#7D5BA6', '#D98E04', '#1F7A7A', '#B23A6B'];

type Row = [string, string, string, AvatarLook['hairStyle'], keyof typeof H, number, Partial<AvatarLook>?];

const ROWS: Row[] = [
  ['Ayşe Yılmaz', 'ayse', 'İstanbul', 'long', 'brown', 0],
  ['Mehmet Kaya', 'mehmetkaya', 'Ankara', 'short', 'black', 2, { mustache: true }],
  ['Zeynep Demir', 'zeynepd', 'İzmir', 'bun', 'black', 1],
  ['Mert Çelik', 'mertcelik', 'İstanbul', 'side', 'chestnut', 1, { beard: true }],
  ['Elif Şahin', 'elifsahin', 'Bursa', 'long', 'blond', 0, { glasses: true }],
  ['Burak Yıldız', 'burak', 'Antalya', 'cap', 'black', 3],
  ['Selin Aydın', 'selin', 'Eskişehir', 'curly', 'red', 0],
  ['Emre Öztürk', 'emreozturk', 'Kocaeli', 'short', 'brown', 2, { glasses: true }],
  ['Deniz Arslan', 'denizarslan', 'Mersin', 'side', 'black', 3],
  ['Can Doğan', 'candogan', 'İstanbul', 'curly', 'black', 4, { beard: true }],
  ['Ece Kılıç', 'ecekilic', 'İzmir', 'bun', 'chestnut', 1, { glasses: true }],
  ['Kerem Aslan', 'kerem', 'Trabzon', 'short', 'black', 1],
  ['Buse Koç', 'busekoc', 'Ankara', 'long', 'black', 2],
  ['Onur Kurt', 'onurkurt', 'Konya', 'bald', 'black', 2, { beard: true }],
  ['Gizem Özdemir', 'gizem', 'Adana', 'curly', 'brown', 3],
  ['Tolga Şimşek', 'tolga', 'Samsun', 'side', 'blond', 0],
  ['Melis Erdem', 'meliserdem', 'İstanbul', 'long', 'red', 0],
  ['Serkan Polat', 'serkanpolat', 'Gaziantep', 'short', 'grey', 2, { mustache: true, glasses: true }],
  ['İrem Aksoy', 'iremaksoy', 'Denizli', 'bun', 'blond', 1],
  ['Hakan Güneş', 'hakangunes', 'Kayseri', 'cap', 'brown', 1, { beard: true }],
  ['Damla Korkmaz', 'damla', 'Muğla', 'curly', 'black', 4],
  ['Barış Tekin', 'baristekin', 'Edirne', 'side', 'brown', 0, { glasses: true }],
  ['Pınar Uçar', 'pinarucar', 'Ankara', 'long', 'chestnut', 3],
  ['Oğuz Yavuz', 'oguzyavuz', 'Diyarbakır', 'short', 'black', 3, { beard: true }],
  ['Sena Bulut', 'senabulut', 'Sakarya', 'bun', 'brown', 2],
];

export const DEMO_FRIENDS: readonly Friend[] = ROWS.map(([full_name, username, city, hairStyle, hair, skin, extra], i) => ({
  id: `demo-${String(i + 1).padStart(2, '0')}`,
  full_name,
  username,
  city,
  birth_date: BIRTH_DATES[i] ?? null,
  avatar: {
    bg: BG[i % BG.length],
    skin: S[skin],
    hair: H[hair],
    hairStyle,
    shirt: BG[(i + 3) % BG.length],
    ...extra,
  },
}));
