import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { AuthError } from '@/lib/auth-service';
import { AVATAR_MAX_BYTES, AVATAR_SIZE, base64Bytes, prepareAvatar } from '@/lib/avatar';

type Save = { base64?: string };
const mockResize = jest.fn((_s: unknown) => {});
const mockSave = jest.fn(async (_o: { format: string; compress: number; base64: boolean }): Promise<Save> => ({ base64: 'AAAA' }));
const mockManipulate = jest.fn((_uri: string) => ({
  resize: mockResize,
  renderAsync: async () => ({ saveAsync: mockSave }),
}));

jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: (uri: string) => mockManipulate(uri) },
  SaveFormat: { JPEG: 'jpeg' },
}));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

const big = 'A'.repeat(Math.ceil(((AVATAR_MAX_BYTES + 10) * 4) / 3));

describe('profil fotoğrafı hazırlama', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSave.mockImplementation(async () => ({ base64: 'AAAA' }));
  });

  it('base64 bayt sayısı', () => {
    expect(base64Bytes('')).toBe(0);
    expect(base64Bytes('AAAA')).toBe(3);
    expect(base64Bytes('AAA=')).toBe(2);
    expect(base64Bytes('AA==')).toBe(1);
    expect(base64Bytes('AA AA\n')).toBe(3);
  });

  it('en uzun kenar 256 px, JPEG, base64', async () => {
    expect(await prepareAvatar({ uri: 'file:///a.jpg', width: 1200, height: 800 })).toBe('AAAA');
    expect(mockResize).toHaveBeenCalledWith({ width: AVATAR_SIZE, height: null });
    expect(mockSave).toHaveBeenCalledWith({ format: 'jpeg', compress: 0.8, base64: true });
    await prepareAvatar({ uri: 'file:///b.jpg', width: 600, height: 900 });
    expect(mockResize).toHaveBeenLastCalledWith({ width: null, height: AVATAR_SIZE });
  });

  it('150 KB üstündeyse daha çok sıkıştırır', async () => {
    mockSave.mockImplementationOnce(async () => ({ base64: big }));
    expect(await prepareAvatar({ uri: 'x', width: 10, height: 10 })).toBe('AAAA');
    expect(mockSave.mock.calls.map((c) => c[0].compress)).toEqual([0.8, 0.6]);
  });

  it('küçültülemez ya da okunamazsa invalid_image', async () => {
    mockSave.mockImplementation(async () => ({ base64: big }));
    const a = await prepareAvatar({ uri: 'x', width: 10, height: 10 }).catch((e: unknown) => e);
    expect(a).toBeInstanceOf(AuthError);
    expect((a as AuthError).code).toBe('invalid_image');
    mockSave.mockImplementation(async () => {
      throw new Error('bozuk dosya');
    });
    expect(((await prepareAvatar({ uri: 'x', width: 10, height: 10 }).catch((e: unknown) => e)) as AuthError).code).toBe('invalid_image');
  });
});
