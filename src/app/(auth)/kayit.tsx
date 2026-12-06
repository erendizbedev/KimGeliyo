import { router } from 'expo-router';
import { useState } from 'react';

import { AuthScreen, ErrorText, Field, PrimaryButton } from '@/components/auth-ui';
import { authErrorMessage, errorToMessage } from '@/lib/errors';
import { isValidEmail, MIN_PASSWORD_LENGTH, normalizeEmail } from '@/lib/validation';
import { supabase } from '@/lib/supabase';

export default function SignUpScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    if (loading) return;
    setError('');
    const mail = normalizeEmail(email);
    if (!fullName.trim()) return setError('Adını yaz.');
    if (!isValidEmail(mail)) return setError('Geçerli bir e-posta adresi yaz.');
    if (password.length < MIN_PASSWORD_LENGTH) return setError('Şifre en az 8 karakter olmalı.');

    setLoading(true);
    let result: Awaited<ReturnType<typeof supabase.auth.signUp>>;
    try {
      result = await supabase.auth.signUp({
        email: mail,
        password,
        options: { data: { full_name: fullName.trim() } },
      });
    } catch (e) {
      return setError(errorToMessage(e));
    } finally {
      setLoading(false);
    }
    const { data, error: err } = result;

    if (err) return setError(authErrorMessage(err));
    // "Confirm email" kapalıysa oturum hemen açılır; yönlendirme otomatik olur.
    if (data.session) return;
    // Supabase, kayıtlı e-postayı sızdırmamak için boş "identities" döner.
    if (data.user && data.user.identities?.length === 0) {
      return setError('Bu e-posta ile zaten bir hesap var. Giriş yap.');
    }
    router.push({ pathname: '/dogrula', params: { email: mail } });
  }

  return (
    <AuthScreen title="HESAP OLUŞTUR" subtitle="E-posta adresinle üye ol.">
      <Field label="Ad Soyad" value={fullName} onChangeText={setFullName} maxLength={80} autoComplete="name" textContentType="name" />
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
        label="Şifre (en az 8 karakter)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <ErrorText>{error}</ErrorText>
      <PrimaryButton title="Hesap oluştur" onPress={onSubmit} loading={loading} />
      <PrimaryButton title="Zaten hesabın var mı? Giriş yap" variant="text" onPress={() => router.replace('/giris')} />
    </AuthScreen>
  );
}
