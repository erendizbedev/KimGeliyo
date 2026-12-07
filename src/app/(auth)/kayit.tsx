import type { ImagePickerAsset } from 'expo-image-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BirthDateField } from '@/components/burc/birth-date-picker';
import { AuthScreen, Brand, ErrorText, Field, FormFrame, InfoText, PrimaryButton, SocialButtons } from '@/components/auth-ui';
import { useSocialSignIn } from '@/components/use-social-sign-in';
import { useAuth } from '@/lib/auth';
import { pickAvatar, prepareAvatar } from '@/lib/avatar';
import { errorToMessage } from '@/lib/errors';
import { isValidUsername, MIN_PASSWORD_LENGTH, normalizeUsername, USERNAME_RULE_MESSAGE } from '@/lib/validation';

export default function SignUpScreen() {
  const { signUp, setAvatar } = useAuth();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [photo, setPhoto] = useState<ImagePickerAsset | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const social = useSocialSignIn();

  async function onPick() {
    try {
      const asset = await pickAvatar();
      if (asset) setPhoto(asset);
    } catch (e) {
      setError(errorToMessage(e, 'Fotoğraf seçilemedi.'));
    }
  }

  async function onSubmit() {
    if (loading) return;
    setError('');
    if (!fullName.trim()) return setError('Adını yaz.');
    if (!isValidUsername(username)) return setError(USERNAME_RULE_MESSAGE);
    if (password.length < MIN_PASSWORD_LENGTH) return setError('Şifre en az 8 karakter olmalı.');
    setLoading(true);
    try {
      await signUp({ fullName, username: normalizeUsername(username), password, birthDate });
      if (photo) {
        // Fotoğraf kaydedilemezse hesap yine açılır; Profil'den tekrar eklenebilir.
        await setAvatar(await prepareAvatar(photo)).catch(() => {});
      }
    } catch (e) {
      setError(errorToMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen title="HESAP OLUŞTUR" subtitle="Profilini oluştur, hemen başla.">
      <Pressable onPress={onPick} style={styles.avatarWrap} accessibilityRole="button" accessibilityLabel="Fotoğraf ekle">
        {photo ? (
          <Image source={{ uri: photo.uri }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarEmpty]}>
            <Text style={styles.avatarPlus}>+</Text>
          </View>
        )}
        <Text style={styles.avatarLabel}>{photo ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle (isteğe bağlı)'}</Text>
      </Pressable>
      <FormFrame>
      <Field testID="kayit-ad" label="Ad Soyad" value={fullName} onChangeText={setFullName} maxLength={80} autoComplete="name" textContentType="name" />
      <Field
        testID="kayit-kullanici"
        label="Kullanıcı adı"
        value={username}
        onChangeText={(t) => setUsername(t.toLowerCase())}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        placeholder="ornek_ad"
        maxLength={20}
      />
      <Field
        testID="kayit-sifre"
        label="Şifre (en az 8 karakter)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <BirthDateField value={birthDate} onChange={setBirthDate} testID="kayit-dogum" />
      </FormFrame>
      <ErrorText>{error}</ErrorText>
      <PrimaryButton testID="kayit-gonder" title="Hesap oluştur" onPress={onSubmit} loading={loading} />
      <SocialButtons action="üye ol" onPress={social.start} busy={social.busy} />
      <InfoText>{social.info}</InfoText>
      <ErrorText>{social.error}</ErrorText>
      <PrimaryButton title="Zaten hesabın var mı? Giriş yap" variant="text" onPress={() => router.replace('/giris')} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  avatarWrap: { alignItems: 'center', gap: 8 },
  avatar: { width: 104, height: 104, borderRadius: 52 },
  avatarEmpty: {
    backgroundColor: Brand.panel,
    borderWidth: 2,
    borderColor: Brand.yellow,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlus: { color: Brand.yellow, fontSize: 40, fontWeight: '300' },
  avatarLabel: { color: Brand.muted, fontSize: 14 },
});
