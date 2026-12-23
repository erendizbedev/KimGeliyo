import { describe, expect, it, jest } from '@jest/globals';

import { ayniysaKoru, listeyiKoru } from '@/lib/ayni-kal';
import { createOnYukleme } from '@/lib/on-yukleme';
import { createJoiner, createRequestSeq, loadLatest } from '@/lib/request-seq';

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe('createJoiner (aynı yenileme iki kez gitmez)', () => {
  const kur = () => {
    const seq = createRequestSeq();
    const joiner = createJoiner<string>(seq);
    const bekleyen: ReturnType<typeof deferred<string>>[] = [];
    const iste = jest.fn(() => {
      const d = deferred<string>();
      bekleyen.push(d);
      return d.promise;
    });
    const yenile = (kisi = 'a') => joiner.suren(kisi) ?? joiner.calistir(kisi, async () => (await loadLatest(seq, iste))?.value ?? 'atıldı');
    return { seq, iste, yenile, bekleyen };
  };

  it('sürerken istenen ikinci yenileme ilkinin sonucunu bekler; bitince yeni istek gider', async () => {
    const { iste, yenile, bekleyen } = kur();
    const p1 = yenile();
    const p2 = yenile();
    expect(iste).toHaveBeenCalledTimes(1);
    bekleyen[0].resolve('liste');
    expect(await Promise.all([p1, p2])).toEqual(['liste', 'liste']);
    void yenile();
    expect(iste).toHaveBeenCalledTimes(2);
  });

  it('arada yerel değişiklik olduysa eski isteğe katılmaz: değişiklikten sonrası yeniden okunur', async () => {
    const { seq, iste, yenile, bekleyen } = kur();
    const p1 = yenile();
    seq.bump();
    const p2 = yenile();
    expect(iste).toHaveBeenCalledTimes(2);
    bekleyen[0].resolve('eski');
    bekleyen[1].resolve('yeni');
    expect(await p1).toBe('atıldı');
    expect(await p2).toBe('yeni');
  });

  it('başka kullanıcı aynı isteğe katılmaz', () => {
    const { iste, yenile } = kur();
    void yenile('a');
    void yenile('b');
    expect(iste).toHaveBeenCalledTimes(2);
  });
});

describe('createOnYukleme', () => {
  it('önden istenen sonuç bir kez kullanılır', async () => {
    const o = createOnYukleme(async () => 'önden');
    const yeniden = jest.fn(async () => 'yeni');
    o.baslat();
    expect(await o.al(yeniden)).toBe('önden');
    expect(yeniden).not.toHaveBeenCalled();
    expect(await o.al(yeniden)).toBe('yeni');
  });

  it('hata verdiyse ya da oturum kapandıysa yeniden istenir', async () => {
    const hatali = createOnYukleme<string>(async () => {
      throw new Error('401');
    });
    hatali.baslat();
    expect(await hatali.al(async () => 'yeni')).toBe('yeni');
    const o = createOnYukleme(async () => 'eski hesap');
    o.baslat();
    o.birak();
    expect(await o.al(async () => 'yeni hesap')).toBe('yeni hesap');
  });
});

describe('listeyiKoru / ayniysaKoru (değişmeyen veri ekranı yeniden çizdirmez)', () => {
  const e = (id: string, ad: string) => ({ id, ad, ic: { n: [1] } });

  it('aynı içerik gelince eski liste ve öğeler korunur', () => {
    const eski = [e('1', 'Kahve'), e('2', 'Maç')];
    expect(listeyiKoru(eski, [e('1', 'Kahve'), e('2', 'Maç')])).toBe(eski);
    expect(ayniysaKoru(eski[0], e('1', 'Kahve'))).toBe(eski[0]);
  });

  it('değişen öğe yenilenir, diğerleri aynı kalır; silinen, eklenen ve sıra değişikliği yansır', () => {
    const eski = [e('1', 'Kahve'), e('2', 'Maç')];
    const y = listeyiKoru(eski, [e('1', 'Çay'), e('2', 'Maç')]);
    expect(y).not.toBe(eski);
    expect(y[0].ad).toBe('Çay');
    expect(y[1]).toBe(eski[1]);
    expect(listeyiKoru(eski, [e('2', 'Maç')])).toEqual([eski[1]]);
    expect(listeyiKoru(eski, [e('2', 'Maç'), e('1', 'Kahve')])).toEqual([eski[1], eski[0]]);
    expect(listeyiKoru(eski, [...eski, e('3', 'Film')])).toHaveLength(3);
  });
});
