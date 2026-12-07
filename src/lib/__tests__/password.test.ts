import { describe, expect, it } from '@jest/globals';

import { SEED_ACCOUNT } from '@/lib/local-auth-service';
import {
  bytesToHex,
  createPasswordRecord,
  hashPassword,
  needsRehash,
  pbkdf2Hex,
  safeEqual,
  verifyPassword,
} from '@/lib/password';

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
    expect(await verifyPassword('admin123', SEED_ACCOUNT, sha256)).toBe(true);
    expect(await verifyPassword('admin124', SEED_ACCOUNT, sha256)).toBe(false);
  });
  it('PBKDF2-SHA256 bilinen test vektörü (RFC 7914)', async () => {
    expect(await pbkdf2Hex('passwd', 'salt', 1)).toBe('55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc');
  });
  it('eski biçim (1000 tur SHA-256) doğrulanır ve yükseltilmesi istenir', async () => {
    const legacy = { salt: 'abc', hash: await hashPassword('gizli-sifre', 'abc', sha256) };
    expect(await verifyPassword('gizli-sifre', legacy, sha256)).toBe(true);
    expect(needsRehash(legacy)).toBe(true);
    const fresh = await createPasswordRecord('gizli-sifre', 'def');
    expect(needsRehash(fresh)).toBe(false);
    expect(await verifyPassword('gizli-sifre', fresh, sha256)).toBe(true);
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
