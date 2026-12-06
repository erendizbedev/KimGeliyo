import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';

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

/** Fotoğrafı "avatars/<kullanıcı-id>/..." yoluna yükler ve herkese açık adresini döner. */
export async function uploadAvatar(userId: string, asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const ext = (asset.mimeType?.split('/')[1] ?? asset.uri.split('.').pop() ?? 'jpg').toLowerCase();
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  const body = await fetch(asset.uri).then((r) => r.arrayBuffer());
  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, body, { contentType: asset.mimeType ?? `image/${ext}`, upsert: true });
  if (error) throw error;
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
}
