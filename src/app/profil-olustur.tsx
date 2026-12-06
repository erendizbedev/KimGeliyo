import type { ImagePickerAsset } from 'expo-image-picker';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthScreen, Brand, ErrorText, Field, PrimaryButton } from '@/components/auth-ui';
import { useAuth } from '@/lib/auth';
import { pickAvatar, uploadAvatar } from '@/lib/avatar';
import { supabase } from '@/lib/supabase';

const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

export default function CreateProfileScreen() {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const user = session!.user;
  const [fullName, setFullName] = useState(
    profile?.full_name ?? (user.user_metadata?.full_name as string | undefined) ?? '',
  );
  const [username, setUsername] = useState('');
  const [photo, setPhoto] = useState<ImagePickerAsset | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onPick() {
    const asset = await pickAvatar();
    if (asset) setPhoto(asset);
  }

  async function onSave() {
    setError('');
    const name = fullName.trim();
    const uname = username.trim().toLowerCase();
    if (!name) return setError('Adını yaz.');
    if (!USERNAME_RE.test(uname)) {
      return setError('Kullanıcı adı 3-20 karakter olmalı; sadece küçük harf, rakam, _ ve . kullanılabilir.');
    }
    setLoading(true);
    try {
      let avatarUrl = profile?.avatar_url ?? null;
      if (photo) avatarUrl = await uploadAvatar(user.id, photo);
      const { error: err } = await supabase
        .from('profiles')
        .upsert({ id: user.id, full_name: name, username: uname, avatar_url: avatarUrl });
      if (err) {
        if (err.code === '23505') throw new Error('Bu kullanıcı adı alınmış. Başka bir tane dene.');
        throw err;
      }
      await refreshProfile();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Profil kaydedilemedi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen title="PROFİLİNİ OLUŞTUR" subtitle="Davet ettiğin kişiler seni böyle görecek.">
      <Pressable onPress={onPick} style={styles.avatarWrap} accessibilityRole="button">
        {photo ? (
          <Image source={{ uri: photo.uri }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarEmpty]}>
            <Text style={styles.avatarPlus}>+</Text>
          </View>
        )}
        <Text style={styles.avatarLabel}>{photo ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle (isteğe bağlı)'}</Text>
      </Pressable>
      <Field label="Ad Soyad" value={fullName} onChangeText={setFullName} />
      <Field
        label="Kullanıcı adı"
        value={username}
        onChangeText={(t) => setUsername(t.toLowerCase())}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="ornek_ad"
      />
      <ErrorText>{error}</ErrorText>
      <PrimaryButton title="Kaydet ve devam et" onPress={onSave} loading={loading} />
      <PrimaryButton title="Çıkış yap" variant="text" onPress={signOut} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  avatarWrap: { alignItems: 'center', gap: 8 },
  avatar: { width: 112, height: 112, borderRadius: 56 },
  avatarEmpty: {
    backgroundColor: Brand.panel,
    borderWidth: 2,
    borderColor: Brand.yellow,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlus: { color: Brand.yellow, fontSize: 44, fontWeight: '300' },
  avatarLabel: { color: Brand.muted, fontSize: 14 },
});
