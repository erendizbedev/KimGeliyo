import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';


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

/** Profil fotoğrafının kenar uzunluğu (px). Ekranda en fazla ~100 dp gösteriliyor. */
const AVATAR_SIZE = 512;

/**
 * Fotoğrafı 512 px JPEG'e küçültür: gösterim hızlanır, cihazda az yer kaplar.
 * Küçültme başarısız olursa orijinal dosya kullanılır.
 */
async function shrinkAvatar(asset: ImagePicker.ImagePickerAsset): Promise<{ uri: string; mimeType: string; ext: string }> {
  try {
    const context = ImageManipulator.manipulate(asset.uri);
    if (!asset.width || asset.width > AVATAR_SIZE) context.resize({ width: AVATAR_SIZE, height: null });
    const image = await context.renderAsync();
    const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    return { uri: result.uri, mimeType: 'image/jpeg', ext: 'jpg' };
  } catch {
    const ext = (asset.mimeType?.split('/')[1] ?? asset.uri.split('.').pop() ?? 'jpg').toLowerCase();
    return { uri: asset.uri, mimeType: asset.mimeType ?? `image/${ext}`, ext };
  }
}

/** Seçilen fotoğrafı 512 px JPEG'e küçültür ve geçici dosya adresini döner. */
export async function prepareAvatar(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  return (await shrinkAvatar(asset)).uri;
}
