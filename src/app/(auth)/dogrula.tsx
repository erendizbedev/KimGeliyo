import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AuthScreen, ErrorText, Field, InfoText, PrimaryButton } from '@/components/auth-ui';
import { authErrorMessage } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const email = params.email ?? '';
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  async function onVerify() {
    setError('');
    const token = code.replace(/\D/g, '');
    if (token.length < 6) return setError('E-postadaki kodu yaz.');
    setLoading(true);
    const { error: err } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
    setLoading(false);
    if (err) setError(authErrorMessage(err));
    // Başarılıysa oturum açılır, profil oluşturma ekranına otomatik geçilir.
  }

  async function onResend() {
    setError('');
    setInfo('');
    const { error: err } = await supabase.auth.resend({ type: 'signup', email });
    if (err) setError(authErrorMessage(err));
    else setInfo('Yeni kod gönderildi.');
  }

  return (
    <AuthScreen title="E-POSTANI DOĞRULA" subtitle={`${email} adresine bir doğrulama kodu gönderdik.`}>
      <Field
        label="Doğrulama kodu"
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={10}
      />
      <ErrorText>{error}</ErrorText>
      <InfoText>{info}</InfoText>
      <PrimaryButton title="Doğrula" onPress={onVerify} loading={loading} />
      <PrimaryButton title="Kodu tekrar gönder" variant="text" onPress={onResend} />
    </AuthScreen>
  );
}
