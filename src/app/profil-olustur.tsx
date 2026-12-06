import type { ImagePickerAsset } from 'expo-image-picker';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthScreen, Brand, ErrorText, Field, PrimaryButton } from '@/components/auth-ui';
import { useAuth } from '@/lib/auth';
import { pickAvatar, uploadAvatar } from '@/lib/avatar';
import { errorToMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { isValidUsername, normalizeUsername, USERNAME_RULE_MESSAGE } from '@/lib/validation';

export default function CreateProfileScreen() {
  const { session, profile, refreshProfile, signOut } = useAuth();
  // Guard sayesinde burada oturum hep var; yine de çıkış anındaki son render'da çökmesin.
  const user = session?.user;
  const [fullName, setFullName] = useState(
    profile?.full_name ?? (user?.user_metadata?.full_name as string | undefined) ?? '',
  );
  const [username, setUsername] = useState('');
  const [photo, setPhoto] = useState<ImagePickerAsset | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onPick() {
    try {
      const asset = await pickAvatar();
      if (asset) setPhoto(asset);
    } catch (e) {
      setError(errorToMessage(e, 'Fotoğraf seçilemedi.'));
    }
  }

  async function onSave() {
    if (loading || !user) return;
    setError('');
    const name = fullName.trim();
    const uname = normalizeUsername(username);
    if (!name) return setError('Adını yaz.');
    if (!isValidUsername(uname)) return setError(USERNAME_RULE_MESSAGE);
    setLoading(true);
    try {
      let avatarUrl = profile?.avatar_url ?? null;
      if (photo) avatarUrl = await uploadAvatar(user.id, photo);
      const { error: err } = await supabase
        .from('profiles')
        .upsert({ id: user.id, full_name: name, username: uname, avatar_url: avatarUrl });
      if (err) throw err;
      await refreshProfile();
    } catch (e) {
      setError(errorToMessage(e, 'Profil kaydedilemedi.'));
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
      <Field label="Ad Soyad" value={fullName} onChangeText={setFullName} maxLength={80} />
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
