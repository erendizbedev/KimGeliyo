import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/drawer/brand-ui';

import { Brand, ErrorText, Field, InfoText, PrimaryButton } from '@/components/auth-ui';
import { useAuth } from '@/lib/auth';
import { pickAvatar, uploadAvatar } from '@/lib/avatar';
import { errorToMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { isValidUsername, normalizeUsername, USERNAME_RULE_MESSAGE } from '@/lib/validation';

export default function ProfileScreen() {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function onChangePhoto() {
    if (!session || photoLoading) return;
    setError('');
    setInfo('');
    try {
      const asset = await pickAvatar();
      if (!asset) return;
      setPhotoLoading(true);
      const url = await uploadAvatar(session.user.id, asset);
      const { error: err } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', session.user.id);
      if (err) throw err;
      await refreshProfile();
      setInfo('Fotoğraf güncellendi.');
    } catch (e) {
      setError(errorToMessage(e, 'Fotoğraf yüklenemedi.'));
    } finally {
      setPhotoLoading(false);
    }
  }

  function startEdit() {
    setFullName(profile?.full_name ?? '');
    setUsername(profile?.username ?? '');
    setError('');
    setInfo('');
    setEditing(true);
  }

  async function onSave() {
    if (!session || saving) return;
    setError('');
    setInfo('');
    const name = fullName.trim();
    const uname = normalizeUsername(username);
    if (!name) return setError('Adını yaz.');
    if (!isValidUsername(uname)) return setError(USERNAME_RULE_MESSAGE);
    setSaving(true);
    try {
      const { error: err } = await supabase
        .from('profiles')
        .update({ full_name: name, username: uname })
        .eq('id', session.user.id);
      if (err) return setError(errorToMessage(err, 'Profil kaydedilemedi.'));
      await refreshProfile();
      setEditing(false);
      setInfo('Profil kaydedildi.');
    } catch (e) {
      setError(errorToMessage(e, 'Profil kaydedilemedi.'));
    } finally {
      setSaving(false);
    }
  }

  const initial = (profile?.full_name ?? profile?.username ?? '?').charAt(0).toLocaleUpperCase('tr');

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <AppHeader title="Profil" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Pressable onPress={onChangePhoto} accessibilityRole="button" accessibilityLabel="Fotoğrafı değiştir">
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarEmpty]}>
                <Text style={styles.initial}>{initial}</Text>
              </View>
            )}
          </Pressable>
          {!editing ? (
            <>
              <Text style={styles.name}>{profile?.full_name}</Text>
              <Text style={styles.username}>@{profile?.username}</Text>
              <Text style={styles.email}>{session?.user.email}</Text>
            </>
          ) : null}
        </View>

        {editing ? (
          <View style={styles.form}>
            <Field label="Ad Soyad" value={fullName} onChangeText={setFullName} maxLength={80} />
            <Field
              label="Kullanıcı adı"
              value={username}
              onChangeText={(t) => setUsername(t.toLowerCase())}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
        ) : null}

        <View style={styles.actions}>
          <ErrorText>{error}</ErrorText>
          <InfoText>{info}</InfoText>
          {editing ? (
            <>
              <PrimaryButton title="Kaydet" onPress={onSave} loading={saving} />
              <PrimaryButton title="Vazgeç" variant="text" onPress={() => setEditing(false)} />
            </>
          ) : (
            <>
              <PrimaryButton title="Profili düzenle" onPress={startEdit} />
              <PrimaryButton
                title="Fotoğrafı değiştir"
                variant="outline"
                onPress={onChangePhoto}
                loading={photoLoading}
              />
              <PrimaryButton title="Çıkış yap" variant="text" onPress={signOut} />
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Brand.black },
  scroll: { flexGrow: 1, padding: 24, paddingBottom: 32 },
  header: { alignItems: 'center', gap: 6, marginTop: 8 },
  avatar: { width: 120, height: 120, borderRadius: 60, marginBottom: 12 },
  avatarEmpty: { backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: Brand.display, fontSize: 56, color: Brand.black },
  name: { fontFamily: Brand.display, fontSize: 32, color: Brand.cream, letterSpacing: 1 },
  username: { fontSize: 16, color: Brand.yellow, fontWeight: '700' },
  email: { fontSize: 14, color: Brand.muted },
  form: { gap: 16, marginTop: 24 },
  actions: { marginTop: 'auto', gap: 12, paddingTop: 24 },
});
