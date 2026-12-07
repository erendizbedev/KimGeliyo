import { router } from 'expo-router';
import { useState } from 'react';

import { AuthScreen, ErrorText, Field, PrimaryButton } from '@/components/auth-ui';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';

export default function SignInScreen() {
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    if (loading) return;
    setError('');
    if (!username.trim() || !password) return setError('Kullanıcı adını ve şifreni yaz.');
    setLoading(true);
    try {
      await signIn(username, password); // Başarılıysa yönlendirme otomatik.
    } catch (e) {
      setError(errorToMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen title="GİRİŞ YAP" subtitle="Tekrar hoş geldin.">
      <Field
        testID="giris-kullanici"
        label="Kullanıcı adı"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
      />
      <Field
        testID="giris-sifre"
        label="Şifre"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={onSubmit}
      />
      <ErrorText>{error}</ErrorText>
      <PrimaryButton testID="giris-gonder" title="Giriş yap" onPress={onSubmit} loading={loading} />
      <PrimaryButton title="Hesabın yok mu? Hesap oluştur" variant="text" onPress={() => router.replace('/kayit')} />
    </AuthScreen>
  );
}
