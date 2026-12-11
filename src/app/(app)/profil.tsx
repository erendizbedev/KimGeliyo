import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BirthDateField } from '@/components/burc/birth-date-picker';
import { ZodiacBadge } from '@/components/burc/zodiac-badge';
import { AppHeader } from '@/components/drawer/brand-ui';
import { SesAyari } from '@/components/ses-ayari';
import { FollowStats, PrivacyPicker } from '@/components/takip/takip-ui';

import { Brand, ErrorText, Field, InfoText, PrimaryButton } from '@/components/auth-ui';
import { useAuth } from '@/lib/auth';
import { pickAvatar, prepareAvatar } from '@/lib/avatar';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import type { ProfilePrivacy } from '@/lib/follow-service';
import { BIO_MAX, isValidUsername, normalizeBio, normalizeUsername, USERNAME_RULE_MESSAGE } from '@/lib/validation';

export default function ProfileScreen() {
  const { session, profile, updateProfile, setAvatar, signOut } = useAuth();
  const { myCounts, myPrivacy, setMyPrivacy } = useFollow();
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [birthDate, setBirthDate] = useState<string | null>(profile?.birth_date ?? null);
  const [bio, setBio] = useState(profile?.bio ?? '');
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
      await setAvatar(await prepareAvatar(asset));
      setInfo('Fotoğraf güncellendi.');
    } catch (e) {
      setError(errorToMessage(e, 'Fotoğraf kaydedilemedi.'));
    } finally {
      setPhotoLoading(false);
    }
  }

  async function onPrivacy(p: ProfilePrivacy) {
    if (p === myPrivacy) return;
    setError('');
    setInfo('');
    try {
      await setMyPrivacy(p);
      setInfo(p === 'private' ? 'Profilin artık gizli.' : 'Profilin artık herkese açık.');
    } catch (e) {
      setError(errorToMessage(e, 'Ayar kaydedilemedi.'));
    }
  }

  function startEdit() {
    setFullName(profile?.full_name ?? '');
    setUsername(profile?.username ?? '');
    setBirthDate(profile?.birth_date ?? null);
    setBio(profile?.bio ?? '');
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
    const about = normalizeBio(bio);
    if (about.length > BIO_MAX) return setError(`Hakkında yazısı en fazla ${BIO_MAX} karakter olabilir.`);
    setSaving(true);
    try {
      await updateProfile({ full_name: name, username: uname, bio: about, birth_date: birthDate });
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
              <ZodiacBadge birthDate={profile?.birth_date} />
              {profile?.bio ? (
                <Text style={styles.bio} testID="profil-bio-metin">
                  {profile.bio}
                </Text>
              ) : null}
              <FollowStats counts={myCounts} />
            </>
          ) : null}
        </View>

        {editing ? (
          <View style={styles.form}>
            <Field testID="profil-ad" label="Ad Soyad" value={fullName} onChangeText={setFullName} maxLength={80} />
            <Field
              testID="profil-kullanici"
              label="Kullanıcı adı"
              value={username}
              onChangeText={(t) => setUsername(t.toLowerCase())}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <BirthDateField value={birthDate} onChange={setBirthDate} testID="profil-dogum" />
            <Field
              testID="profil-bio"
              label={`Hakkında (${bio.length}/${BIO_MAX})`}
              value={bio}
              onChangeText={setBio}
              maxLength={BIO_MAX}
              multiline
              placeholder="Kendinden kısaca bahset"
              style={styles.bioInput}
            />
          </View>
        ) : (
          <View style={styles.form}>
            <PrivacyPicker value={myPrivacy} onChange={onPrivacy} />
            <SesAyari />
          </View>
        )}

        <View style={styles.actions}>
          <ErrorText>{error}</ErrorText>
          <InfoText>{info}</InfoText>
          {editing ? (
            <>
              <PrimaryButton testID="profil-kaydet" title="Kaydet" onPress={onSave} loading={saving} />
              <PrimaryButton title="Vazgeç" variant="text" onPress={() => setEditing(false)} />
            </>
          ) : (
            <>
              <PrimaryButton testID="profil-duzenle" title="Profili düzenle" onPress={startEdit} />
              <PrimaryButton
                testID="profil-foto"
                title="Fotoğrafı değiştir"
                variant="outline"
                onPress={onChangePhoto}
                loading={photoLoading}
              />
              <PrimaryButton testID="profil-cikis" title="Çıkış yap" variant="text" onPress={signOut} />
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
  form: { gap: 16, marginTop: 24 },
  bio: { fontSize: 15, lineHeight: 22, color: Brand.cream, textAlign: 'center', marginTop: 4, maxWidth: 320 },
  bioInput: { minHeight: 96, textAlignVertical: 'top' },
  actions: { marginTop: 'auto', gap: 12, paddingTop: 24 },
});
