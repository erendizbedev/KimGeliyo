import type { ImagePickerAsset } from 'expo-image-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BirthDateField } from '@/components/burc/birth-date-picker';
import { AltBaglanti, AuthScreen, Brand, ErrorText, Field, FormFrame, InfoText, PrimaryButton, SocialButtons, type TextInputRef } from '@/components/auth-ui';
import { useSocialSignIn } from '@/components/use-social-sign-in';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { AuthError } from '@/lib/auth-service';
import { pickAvatar, prepareAvatar } from '@/lib/avatar';
import { errorToMessage } from '@/lib/errors';
import { MAX_PASSWORD_LENGTH, normalizeUsername, validateSignUp, type SignUpErrors, type SignUpForm } from '@/lib/validation';
import { Bosluk } from '@/constants/olcu';

type Alan = keyof SignUpForm;

export default function SignUpScreen() {
  const { signUp, setAvatar } = useAuth();
  const [form, setForm] = useState<SignUpForm>({ fullName: '', username: '', password: '', passwordAgain: '' });
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [photo, setPhoto] = useState<ImagePickerAsset | null>(null);
  /** Hatası gösterilecek alanlar: kullanıcı alandan çıkınca ya da "Hesap oluştur"a basınca açılır. */
  const [touched, setTouched] = useState<Partial<Record<Alan, boolean>>>({});
  /** Sunucu tarafı (ör. kullanıcı adı alınmış) alan hatası; alan değişince silinir. */
  const [serverErrors, setServerErrors] = useState<SignUpErrors>({});
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const social = useSocialSignIn();

  const usernameRef = useRef<TextInputRef>(null);
  const passwordRef = useRef<TextInputRef>(null);
  const passwordAgainRef = useRef<TextInputRef>(null);

  const errors = validateSignUp(form);
  const hasErrors = Object.keys(errors).length > 0;
  const shown = (k: Alan) => serverErrors[k] ?? (touched[k] ? errors[k] : undefined);

  function set(k: Alan, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
    if (serverErrors[k]) setServerErrors((e) => ({ ...e, [k]: undefined }));
  }
  const touch = (k: Alan) => () => setTouched((t) => (t[k] ? t : { ...t, [k]: true }));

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
    setTouched({ fullName: true, username: true, password: true, passwordAgain: true });
    const first = (['fullName', 'username', 'password', 'passwordAgain'] as const).find((k) => errors[k]);
    if (first) {
      setSubmitted(true);
      if (first === 'username') usernameRef.current?.focus();
      else if (first === 'password') passwordRef.current?.focus();
      else if (first === 'passwordAgain') passwordAgainRef.current?.focus();
      return;
    }
    setLoading(true);
    try {
      await signUp({ fullName: form.fullName.trim(), username: normalizeUsername(form.username), password: form.password, birthDate });
      if (photo) {
        // Fotoğraf kaydedilemezse hesap yine açılır; Profil'den tekrar eklenebilir.
        await setAvatar(await prepareAvatar(photo)).catch(() => {});
      }
    } catch (e) {
      if (e instanceof AuthError && (e.code === 'username_taken' || e.code === 'invalid_username')) {
        setServerErrors({ username: errorToMessage(e) });
        usernameRef.current?.focus();
      } else {
        setError(errorToMessage(e));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen title="Kayıt ol" subtitle="Profilini oluştur, hemen başla." onGeri={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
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
        <Field
          testID="kayit-ad"
          label="Ad Soyad"
          value={form.fullName}
          onChangeText={(t) => set('fullName', t)}
          onBlur={touch('fullName')}
          error={shown('fullName')}
          placeholder="Adın ve soyadın"
          maxLength={80}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => usernameRef.current?.focus()}
        />
        <Field
          ref={usernameRef}
          testID="kayit-kullanici"
          label="Kullanıcı adı"
          value={form.username}
          onChangeText={(t) => set('username', t.toLocaleLowerCase('en-US').replace(/\s/g, ''))}
          onBlur={touch('username')}
          error={shown('username')}
          hint="3-20 karakter: küçük harf, rakam, _ ve ."
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          placeholder="ornek_ad"
          maxLength={20}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <Field
          ref={passwordRef}
          testID="kayit-sifre"
          label="Şifre"
          value={form.password}
          onChangeText={(t) => set('password', t)}
          onBlur={touch('password')}
          error={shown('password')}
          hint="En az 8 karakter."
          secureTextEntry
          maxLength={MAX_PASSWORD_LENGTH}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordAgainRef.current?.focus()}
        />
        <Field
          ref={passwordAgainRef}
          testID="kayit-sifre-tekrar"
          label="Şifre (tekrar)"
          value={form.passwordAgain}
          onChangeText={(t) => set('passwordAgain', t)}
          onBlur={touch('passwordAgain')}
          error={shown('passwordAgain')}
          secureTextEntry
          maxLength={MAX_PASSWORD_LENGTH}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
        />
        <BirthDateField value={birthDate} onChange={setBirthDate} testID="kayit-dogum" />
      </FormFrame>
      <ErrorText>{error || (submitted && hasErrors ? 'Kırmızı işaretli alanları düzelt.' : '')}</ErrorText>
      <PrimaryButton testID="kayit-gonder" title="Hesap oluştur" onPress={onSubmit} loading={loading} />
      <SocialButtons action="devam et" onPress={social.start} busy={social.busy} />
      <InfoText>{social.info}</InfoText>
      <ErrorText>{social.error}</ErrorText>
      <AltBaglanti soru="Zaten hesabın var mı?" eylem="Giriş yap" onPress={() => router.replace('/giris')} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  avatarWrap: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  avatarEmpty: {
    backgroundColor: Brand.panel,
    borderWidth: 2,
    borderColor: Brand.yellow,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlus: { color: Brand.yellow, fontSize: Yazi.dev, fontWeight: '300' },
  avatarLabel: { color: Brand.muted, fontSize: Yazi.govde },
});
