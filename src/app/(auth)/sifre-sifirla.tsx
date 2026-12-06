import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AuthScreen, ErrorText, Field, InfoText, PrimaryButton } from '@/components/auth-ui';
import { authErrorMessage, errorToMessage } from '@/lib/errors';
import { digitsOnly, isValidEmail, MIN_PASSWORD_LENGTH, normalizeEmail } from '@/lib/validation';
import { supabase } from '@/lib/supabase';

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSend() {
    if (loading) return;
    setError('');
    const mail = normalizeEmail(email);
    if (!isValidEmail(mail)) return setError('Geçerli bir e-posta adresi yaz.');
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(mail);
      if (err) return setError(authErrorMessage(err));
      setEmail(mail);
      setSent(true);
    } catch (e) {
      setError(errorToMessage(e));
    } finally {
      setLoading(false);
    }
  }

  async function onReset() {
    if (loading) return;
    setError('');
    const token = digitsOnly(code);
    if (token.length < 6) return setError('E-postadaki kodu yaz.');
    if (password.length < MIN_PASSWORD_LENGTH) return setError('Yeni şifre en az 8 karakter olmalı.');
    setLoading(true);
    try {
      const { error: otpErr } = await supabase.auth.verifyOtp({ email, token, type: 'recovery' });
      if (otpErr) return setError(authErrorMessage(otpErr));
      const { error: updErr } = await supabase.auth.updateUser({ password });
      if (updErr) setError(authErrorMessage(updErr));
    } catch (e) {
      setError(errorToMessage(e));
    } finally {
      setLoading(false);
    }
  }

  if (!sent) {
    return (
      <AuthScreen title="ŞİFRE SIFIRLA" subtitle="E-posta adresine bir kod göndereceğiz.">
        <Field
          label="E-posta"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <ErrorText>{error}</ErrorText>
        <PrimaryButton title="Kod gönder" onPress={onSend} loading={loading} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="YENİ ŞİFRE" subtitle={`${email} adresine gelen kodu ve yeni şifreni yaz.`}>
      <Field label="Kod" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={10} />
      <Field
        label="Yeni şifre (en az 8 karakter)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
      />
      <ErrorText>{error}</ErrorText>
      <InfoText>Şifre değişince otomatik giriş yapılır.</InfoText>
      <PrimaryButton title="Şifreyi değiştir" onPress={onReset} loading={loading} />
    </AuthScreen>
  );
}
