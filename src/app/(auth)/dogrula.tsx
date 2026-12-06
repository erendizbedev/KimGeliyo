import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AuthScreen, ErrorText, Field, InfoText, PrimaryButton } from '@/components/auth-ui';
import { authErrorMessage, errorToMessage } from '@/lib/errors';
import { digitsOnly } from '@/lib/validation';
import { supabase } from '@/lib/supabase';

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const email = params.email ?? '';
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  async function onVerify() {
    if (loading) return;
    setError('');
    const token = digitsOnly(code);
    if (token.length < 6) return setError('E-postadaki kodu yaz.');
    if (!email) return setError('E-posta adresi bulunamadı. Geri dönüp tekrar dene.');
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
      if (err) setError(authErrorMessage(err));
    } catch (e) {
      setError(errorToMessage(e));
    } finally {
      setLoading(false);
    }
    // Başarılıysa oturum açılır, profil oluşturma ekranına otomatik geçilir.
  }

  async function onResend() {
    setError('');
    setInfo('');
    try {
      const { error: err } = await supabase.auth.resend({ type: 'signup', email });
      if (err) setError(authErrorMessage(err));
      else setInfo('Yeni kod gönderildi.');
    } catch (e) {
      setError(errorToMessage(e));
    }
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
