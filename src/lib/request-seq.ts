/**
 * Eski yenileme cevabı yeni veriyi ezmesin: her yenileme bir sıra numarası alır; sonuç geldiğinde
 * arada daha yeni bir yenileme başladıysa ya da yerel bir değişiklik olduysa (ör. takip butonu,
 * etkinliğe yanıt) bu sonuç yazılmaz.
 */
export type RequestSeq = {
  /** Yenileme başlarken çağrılır; dönen numara sonuç gelince isCurrent ile denetlenir. */
  start(): number;
  /** Yerel değişiklik oldu: o ana kadar başlamış yenilemelerin sonucu eskidir. */
  bump(): void;
  /** Bu numaradan sonra ne yeni yenileme ne yerel değişiklik oldu mu? */
  isCurrent(token: number): boolean;
  /** Bu numaradan sonra daha yeni bir yenileme başladı mı? (O yazacak.) */
  superseded(token: number): boolean;
};

export function createRequestSeq(): RequestSeq {
  let version = 0;
  let lastStart = 0;
  return {
    start: () => (lastStart = ++version),
    bump: () => {
      version++;
    },
    isCurrent: (token) => token === version,
    superseded: (token) => token !== lastStart,
  };
}

/**
 * load'u çalıştırır. Daha yeni bir yenileme başladıysa null döner (sonucu o yazar). Sürerken yerel bir
 * değişiklik olduysa sunucudan yeniden okur; `tries` deneme dolunca son sonucu yine döner (ekran
 * "yükleniyor"da kalmasın). load hata atmamalı (hatayı da bir sonuç olarak döndürmeli).
 */
export async function loadLatest<T>(seq: RequestSeq, load: () => Promise<T>, tries = 3): Promise<{ value: T } | null> {
  for (let i = 1; ; i++) {
    const token = seq.start();
    const value = await load();
    if (seq.superseded(token)) return null;
    if (seq.isCurrent(token) || i >= tries) return { value };
  }
}
