import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { AuthError } from '@/lib/auth-service';

/** Galeriden kare bir fotoğraf seçtirir. İptal edilirse null döner. */
export async function pickAvatar(): Promise<ImagePicker.ImagePickerAsset | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
  });
  if (result.canceled) return null;
  return result.assets[0] ?? null;
}

/** Sunucuya gönderilen profil fotoğrafının en uzun kenarı (px, api/API.md 6.1). */
export const AVATAR_SIZE = 256;
/** Sunucunun kabul ettiği en büyük JPEG (bayt). */
export const AVATAR_MAX_BYTES = 153_600;

/** base64 metnin çözülmüş bayt sayısı. */
export function base64Bytes(b64: string): number {
  const clean = b64.replace(/\s/g, '');
  const pad = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.floor((clean.length * 3) / 4) - pad;
}

/**
 * Seçilen fotoğrafı en çok 256 px JPEG'e küçültür ve base64 döner (PUT /me/avatar için).
 * Fotoğraf telefonda saklanmaz; geçici dosya sistemin önbelleğinde kalır.
 */
export async function prepareAvatar(asset: Pick<ImagePicker.ImagePickerAsset, 'uri' | 'width' | 'height'>): Promise<string> {
  try {
    for (const compress of [0.8, 0.6, 0.4]) {
      const context = ImageManipulator.manipulate(asset.uri);
      const wide = (asset.width ?? 0) >= (asset.height ?? 0);
      if (wide) context.resize({ width: AVATAR_SIZE, height: null });
      else context.resize({ width: null, height: AVATAR_SIZE });
      const image = await context.renderAsync();
      const result = await image.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
      if (result.base64 && base64Bytes(result.base64) <= AVATAR_MAX_BYTES) return result.base64;
    }
  } catch {
    // Aşağıda kullanıcıya anlaşılır hata verilir.
  }
  throw new AuthError('invalid_image');
}

/* ---------- Etkinlik görseli (Tasarım 359/360) ---------- */

/** Sunucuya gönderilen etkinlik görselinin genişliği (px, api/API.md PUT /events/:id/image). */
export const EVENT_IMAGE_WIDTH = 1080;
/** Sunucunun kabul ettiği en büyük JPEG (400 KB). */
export const EVENT_IMAGE_MAX_BYTES = 409_600;

/** Galeriden etkinlik görseli seçtirir (yatay kırpma). İptal edilirse null. */
export async function pickEventImage(): Promise<ImagePicker.ImagePickerAsset | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [16, 9],
    quality: 0.8,
  });
  if (result.canceled) return null;
  return result.assets[0] ?? null;
}

/** Seçilen görseli en çok 1080 px genişlikte JPEG'e küçültür ve base64 döner. */
export async function prepareEventImage(asset: Pick<ImagePicker.ImagePickerAsset, 'uri' | 'width' | 'height'>): Promise<string> {
  try {
    for (const [width, compress] of [
      [EVENT_IMAGE_WIDTH, 0.75],
      [EVENT_IMAGE_WIDTH, 0.55],
      [720, 0.5],
    ] as const) {
      const context = ImageManipulator.manipulate(asset.uri);
      if ((asset.width ?? 0) > width) context.resize({ width, height: null });
      const image = await context.renderAsync();
      const result = await image.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
      if (result.base64 && base64Bytes(result.base64) <= EVENT_IMAGE_MAX_BYTES) return result.base64;
    }
  } catch {
    // Aşağıda anlaşılır hata verilir.
  }
  throw new AuthError('invalid_image');
}
