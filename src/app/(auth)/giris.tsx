import { router } from 'expo-router';
import { useState } from 'react';

import { AuthScreen, ErrorText, Field, PrimaryButton } from '@/components/auth-ui';
import { authErrorMessage } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    setError('');
    const mail = email.trim().toLowerCase();
    if (!mail || !password) return setError('E-posta ve şifreni yaz.');
    setLoading(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email: mail, password });
    setLoading(false);
    if (!err) return; // Oturum açıldı; yönlendirme otomatik.
    if (err.code === 'email_not_confirmed') {
      await supabase.auth.resend({ type: 'signup', email: mail });
      router.push({ pathname: '/dogrula', params: { email: mail } });
      return;
    }
    setError(authErrorMessage(err));
  }

  return (
    <AuthScreen title="GİRİŞ YAP" subtitle="Tekrar hoş geldin.">
      <Field
        label="E-posta"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Field
        label="Şifre"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
      />
      <ErrorText>{error}</ErrorText>
      <PrimaryButton title="Giriş yap" onPress={onSubmit} loading={loading} />
      <PrimaryButton
        title="Şifremi unuttum"
        variant="text"
        onPress={() => router.push({ pathname: '/sifre-sifirla', params: { email: email.trim().toLowerCase() } })}
      />
      <PrimaryButton title="Hesabın yok mu? Hesap oluştur" variant="text" onPress={() => router.replace('/kayit')} />
    </AuthScreen>
  );
}
