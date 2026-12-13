import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { AuthScreen, ErrorText, Field, FormFrame, InfoText, PrimaryButton, SocialButtons, type TextInputRef } from '@/components/auth-ui';
import { useSocialSignIn } from '@/components/use-social-sign-in';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { acilisSesiniAtla, sesCal } from '@/lib/ses';

export default function SignInScreen() {
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const social = useSocialSignIn();
  const passwordRef = useRef<TextInputRef>(null);

  async function onSubmit() {
    if (loading) return;
    setError('');
    if (!username.trim() || !password) return setError('Kullanıcı adını ve şifreni yaz.');
    setLoading(true);
    try {
      // Oturum açılınca ana akış açılır; giriş sesi çalacağı için açılış sesi (marka) çakışmasın.
      acilisSesiniAtla();
      await signIn(username, password); // Başarılıysa yönlendirme otomatik.
      sesCal('giris_basarili');
    } catch (e) {
      setError(errorToMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen title="Giriş yap" subtitle="Tekrar hoş geldin.">
      <FormFrame>
      <Field
        testID="giris-kullanici"
        label="Kullanıcı adı"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <Field
        ref={passwordRef}
        testID="giris-sifre"
        label="Şifre"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
      />
      </FormFrame>
      <ErrorText>{error}</ErrorText>
      <PrimaryButton testID="giris-gonder" title="Giriş yap" onPress={onSubmit} loading={loading} />
      <PrimaryButton testID="giris-sifremi-unuttum" title="Şifremi unuttum" variant="text" onPress={() => router.push('/sifremi-unuttum')} />
      <SocialButtons action="giriş yap" onPress={social.start} busy={social.busy} />
      <InfoText>{social.info}</InfoText>
      <ErrorText>{social.error}</ErrorText>
      <PrimaryButton title="Hesabın yok mu? Hesap oluştur" variant="text" onPress={() => router.replace('/kayit')} />
    </AuthScreen>
  );
}
