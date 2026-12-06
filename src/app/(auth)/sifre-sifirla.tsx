import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AuthScreen, ErrorText, Field, InfoText, PrimaryButton } from '@/components/auth-ui';
import { authErrorMessage } from '@/lib/auth';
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
    setError('');
    const mail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(mail)) return setError('Geçerli bir e-posta adresi yaz.');
    setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(mail);
    setLoading(false);
    if (err) return setError(authErrorMessage(err));
    setEmail(mail);
    setSent(true);
  }

  async function onReset() {
    setError('');
    const token = code.replace(/\D/g, '');
    if (token.length < 6) return setError('E-postadaki kodu yaz.');
    if (password.length < 8) return setError('Yeni şifre en az 8 karakter olmalı.');
    setLoading(true);
    const { error: otpErr } = await supabase.auth.verifyOtp({ email, token, type: 'recovery' });
    if (otpErr) {
      setLoading(false);
      return setError(authErrorMessage(otpErr));
    }
    const { error: updErr } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updErr) setError(authErrorMessage(updErr));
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
