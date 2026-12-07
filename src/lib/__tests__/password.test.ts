import { describe, expect, it } from '@jest/globals';

import { SEED_ACCOUNT } from '@/lib/local-auth-service';
import { bytesToHex, hashPassword, safeEqual } from '@/lib/password';

// Testler Node'da çalışır; Node tipleri projede yok, gereken kısım burada tanımlı.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const nodeCrypto = require('crypto') as {
  createHash(alg: 'sha256'): { update(s: string, enc: 'utf8'): { digest(enc: 'hex'): string } };
  randomBytes(n: number): { toString(enc: 'hex'): string };
  randomUUID(): string;
};
const { createHash } = nodeCrypto;

const sha256 = async (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

describe('şifre karması', () => {
  it('deneme hesabının karması admin123 ile eşleşir', async () => {
    expect(await hashPassword('admin123', SEED_ACCOUNT.salt, sha256)).toBe(SEED_ACCOUNT.hash);
  });
  it('farklı tuz farklı karma üretir', async () => {
    expect(await hashPassword('x', 'a', sha256, 3)).not.toBe(await hashPassword('x', 'b', sha256, 3));
  });
  it('safeEqual', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'ab')).toBe(false);
  });
  it('bytesToHex', () => {
    expect(bytesToHex(new Uint8Array([0, 15, 255]))).toBe('000fff');
  });
});
