import { router } from 'expo-router';
import { useState } from 'react';

import { AuthScreen, ErrorText, Field, PrimaryButton } from '@/components/auth-ui';
import { authErrorMessage, errorToMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    if (loading) return;
    setError('');
    const girdi = email.trim().toLowerCase();
    if (!girdi || !password) return setError('E-posta / kullanıcı adı ve şifreni yaz.');
    setLoading(true);
    try {
      let mail = girdi;
      if (!girdi.includes('@')) {
        // Kullanıcı adıyla giriş: kayıtlı e-postayı sunucudan bul.
        const { data, error: rpcErr } = await supabase.rpc('login_email', { p_username: girdi });
        if (rpcErr) return setError(authErrorMessage(rpcErr));
        if (typeof data !== 'string' || !data) return setError('Bu kullanıcı adıyla bir hesap yok.');
        mail = data;
      }
      const { error: err } = await supabase.auth.signInWithPassword({ email: mail, password });
      if (!err) return; // Oturum açıldı; yönlendirme otomatik.
      if (err.code === 'email_not_confirmed') {
        await supabase.auth.resend({ type: 'signup', email: mail });
        router.push({ pathname: '/dogrula', params: { email: mail } });
        return;
      }
      setError(authErrorMessage(err));
    } catch (e) {
      setError(errorToMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen title="GİRİŞ YAP" subtitle="Tekrar hoş geldin.">
      <Field
        label="E-posta veya kullanıcı adı"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        keyboardType="email-address"
        textContentType="username"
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
        onPress={() =>
          router.push({
            pathname: '/sifre-sifirla',
            params: { email: email.includes('@') ? email.trim().toLowerCase() : '' },
          })
        }
      />
      <PrimaryButton title="Hesabın yok mu? Hesap oluştur" variant="text" onPress={() => router.replace('/kayit')} />
    </AuthScreen>
  );
}
