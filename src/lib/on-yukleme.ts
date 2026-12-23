/**
 * Önden yükleme: açılışta bir istek, onu kullanacak ekran hazır olmadan yola çıkar. Sonuç yalnız bellekte ve bir kez
 * kullanılır (telefona yazılmaz). Hata verdiyse kullanan taraf isteği kendisi yeniler.
 */
export type OnYukleme<T> = {
  baslat(): void;
  /** Bekleyen sonucu atar (oturum kapandı, bağlantı yok). */
  birak(): void;
  /** Önden istenen varsa onu, yoksa (ya da hata verdiyse) `yeniden`i döner. */
  al(yeniden: () => Promise<T>): Promise<T>;
};

export function createOnYukleme<T>(iste: () => Promise<T>): OnYukleme<T> {
  let bekleyen: Promise<T> | null = null;
  return {
    baslat() {
      const p = iste();
      p.catch(() => {});
      bekleyen = p;
    },
    birak() {
      bekleyen = null;
    },
    al(yeniden) {
      const p = bekleyen;
      bekleyen = null;
      return p ? p.catch(() => yeniden()) : yeniden();
    },
  };
}
