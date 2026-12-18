import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { base64Bytes } from '@/lib/avatar';
import { EK_EN_BUYUK_BAYT, EK_EN_UZUN_KENAR } from '@/lib/iletisim';

/**
 * "Bize ulaşın" ekran görüntüsünü en uzun kenarı 1280 px JPEG'e küçültür, 400 KB altına sıkıştırır,
 * base64 döner (POST /geri-bildirim "ek"). Olmazsa null döner; hata fırlatmaz.
 */
export async function ekHazirla(foto: { uri: string; width?: number; height?: number }): Promise<string | null> {
  try {
    const genis = (foto.width ?? 0) >= (foto.height ?? 0);
    const uzun = Math.max(foto.width ?? 0, foto.height ?? 0);
    for (const compress of [0.7, 0.5, 0.35]) {
      const context = ImageManipulator.manipulate(foto.uri);
      if (!uzun || uzun > EK_EN_UZUN_KENAR) {
        if (genis) context.resize({ width: EK_EN_UZUN_KENAR, height: null });
        else context.resize({ width: null, height: EK_EN_UZUN_KENAR });
      }
      const image = await context.renderAsync();
      const sonuc = await image.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
      if (sonuc.base64 && base64Bytes(sonuc.base64) <= EK_EN_BUYUK_BAYT) return sonuc.base64;
    }
  } catch {
    // Aşağıda kullanıcıya anlaşılır uyarı gösterilir.
  }
  return null;
}
