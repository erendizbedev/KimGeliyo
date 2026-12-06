import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AuthScreen, ErrorText, Field, InfoText, PrimaryButton } from '@/components/auth-ui';
import { authErrorMessage } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function PhoneVerifyScreen() {
  const { telefon = '' } = useLocalSearchParams<{ telefon?: string }>();
  const [kod, setKod] = useState('');
  const [hata, setHata] = useState('');
  const [bilgi, setBilgi] = useState('');
  const [yukleniyor, setYukleniyor] = useState(false);

  async function dogrula() {
    setHata('');
    const token = kod.replace(/\D/g, '');
    if (token.length < 6) return setHata('SMS ile gelen kodu yaz.');
    setYukleniyor(true);
    const { error } = await supabase.auth.verifyOtp({ phone: telefon, token, type: 'sms' });
    setYukleniyor(false);
    if (error) setHata(authErrorMessage(error));
  }

  async function tekrarGonder() {
    setHata('');
    setBilgi('');
    const { error } = await supabase.auth.signInWithOtp({ phone: telefon });
    if (error) setHata(authErrorMessage(error));
    else setBilgi('Yeni kod gönderildi.');
  }

  return (
    <AuthScreen title="KODU GİR" subtitle={`${telefon} numarasına SMS ile bir kod gönderdik.`}>
      <Field
        label="Doğrulama kodu"
        value={kod}
        onChangeText={setKod}
        keyboardType="number-pad"
        autoComplete="sms-otp"
        textContentType="oneTimeCode"
        maxLength={10}
      />
      <ErrorText>{hata}</ErrorText>
      <InfoText>{bilgi}</InfoText>
      <PrimaryButton title="Doğrula" onPress={dogrula} loading={yukleniyor} />
      <PrimaryButton title="Kodu tekrar gönder" variant="text" onPress={tekrarGonder} />
    </AuthScreen>
  );
}
