import { describe, expect, it } from '@jest/globals';

import { createRequestSeq, loadLatest } from '@/lib/request-seq';

/** Elle çözülen söz: yenilemelerin sırasını test belirler. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe('createRequestSeq', () => {
  it('arada bir şey olmadıysa sonuç günceldir', () => {
    const seq = createRequestSeq();
    const t = seq.start();
    expect(seq.isCurrent(t)).toBe(true);
    expect(seq.superseded(t)).toBe(false);
  });

  it('daha yeni yenileme başlayınca eskisi güncel değil ve geçilmiş sayılır', () => {
    const seq = createRequestSeq();
    const old = seq.start();
    const fresh = seq.start();
    expect(seq.isCurrent(old)).toBe(false);
    expect(seq.superseded(old)).toBe(true);
    expect(seq.isCurrent(fresh)).toBe(true);
  });

  it('yerel değişiklik başlamış yenilemeyi eskitir ama geçilmiş saymaz', () => {
    const seq = createRequestSeq();
    const t = seq.start();
    seq.bump();
    expect(seq.isCurrent(t)).toBe(false);
    expect(seq.superseded(t)).toBe(false);
    // Değişiklikten sonra başlayan yenileme günceldir.
    expect(seq.isCurrent(seq.start())).toBe(true);
  });
});

describe('loadLatest', () => {
  it('tek yenilemenin sonucunu döner', async () => {
    const seq = createRequestSeq();
    expect(await loadLatest(seq, async () => 'liste')).toEqual({ value: 'liste' });
  });

  it('eski yenileme yeni yenilemeden sonra bitse de yazılmaz', async () => {
    const seq = createRequestSeq();
    const slow = deferred<string>();
    const fast = deferred<string>();
    const first = loadLatest(seq, () => slow.promise);
    const second = loadLatest(seq, () => fast.promise);
    fast.resolve('yeni');
    expect(await second).toEqual({ value: 'yeni' });
    slow.resolve('eski');
    expect(await first).toBeNull();
  });

  it('yeniden okurken daha yeni yenileme başlarsa yazmaz', async () => {
    const seq = createRequestSeq();
    const first = deferred<string>();
    const second = deferred<string>();
    const answers = [first.promise, second.promise];
    let calls = 0;
    const result = loadLatest(seq, () => answers[calls++]);
    seq.bump();
    first.resolve('eski');
    await new Promise((r) => setTimeout(r, 0));
    expect(calls).toBe(2);
    const newer = loadLatest(seq, async () => 'en yeni');
    second.resolve('arada');
    expect(await result).toBeNull();
    expect(await newer).toEqual({ value: 'en yeni' });
  });

  it('sürerken yerel değişiklik olursa sunucudan yeniden okur', async () => {
    const seq = createRequestSeq();
    const first = deferred<string>();
    const answers = [first.promise, Promise.resolve('değişiklikten sonra')];
    let calls = 0;
    const result = loadLatest(seq, () => answers[calls++]);
    seq.bump(); // ör. takip butonuna basıldı
    first.resolve('değişiklikten önce');
    expect(await result).toEqual({ value: 'değişiklikten sonra' });
    expect(calls).toBe(2);
  });

  it('her seferinde yerel değişiklik olursa en çok `tries` kez dener, sonra son sonucu döner', async () => {
    const seq = createRequestSeq();
    let calls = 0;
    const result = await loadLatest(
      seq,
      async () => {
        calls++;
        seq.bump();
        return calls;
      },
      3,
    );
    expect(result).toEqual({ value: 3 });
    expect(calls).toBe(3);
  });
});
