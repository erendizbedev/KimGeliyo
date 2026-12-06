import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Brand, ErrorText, PrimaryButton } from '@/components/auth-ui';
import { useAuth } from '@/lib/auth';
import { pickAvatar, uploadAvatar } from '@/lib/avatar';
import { supabase } from '@/lib/supabase';

export default function ProfileScreen() {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onChangePhoto() {
    if (!session) return;
    const asset = await pickAvatar();
    if (!asset) return;
    setError('');
    setLoading(true);
    try {
      const url = await uploadAvatar(session.user.id, asset);
      const { error: err } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', session.user.id);
      if (err) throw err;
      await refreshProfile();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Fotoğraf yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }

  const initial = (profile?.full_name ?? profile?.username ?? '?').charAt(0).toLocaleUpperCase('tr');

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        {profile?.avatar_url ? (
          <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarEmpty]}>
            <Text style={styles.initial}>{initial}</Text>
          </View>
        )}
        <Text style={styles.name}>{profile?.full_name}</Text>
        <Text style={styles.username}>@{profile?.username}</Text>
        <Text style={styles.email}>{session?.user.email}</Text>
      </View>
      <View style={styles.actions}>
        <ErrorText>{error}</ErrorText>
        <PrimaryButton title="Fotoğrafı değiştir" variant="outline" onPress={onChangePhoto} loading={loading} />
        <PrimaryButton title="Çıkış yap" variant="text" onPress={signOut} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Brand.black, padding: 24 },
  header: { alignItems: 'center', gap: 6, marginTop: 32 },
  avatar: { width: 120, height: 120, borderRadius: 60, marginBottom: 12 },
  avatarEmpty: { backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: Brand.display, fontSize: 56, color: Brand.black },
  name: { fontFamily: Brand.display, fontSize: 32, color: Brand.cream, letterSpacing: 1 },
  username: { fontSize: 16, color: Brand.yellow, fontWeight: '700' },
  email: { fontSize: 14, color: Brand.muted },
  actions: { marginTop: 'auto', gap: 12, paddingBottom: 96 },
});
