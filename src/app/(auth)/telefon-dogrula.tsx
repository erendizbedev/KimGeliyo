import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AuthScreen, ErrorText, Field, InfoText, PrimaryButton } from '@/components/auth-ui';
import { authErrorMessage, errorToMessage } from '@/lib/errors';
import { digitsOnly } from '@/lib/validation';
import { supabase } from '@/lib/supabase';

export default function PhoneVerifyScreen() {
  const { telefon = '' } = useLocalSearchParams<{ telefon?: string }>();
  const [kod, setKod] = useState('');
  const [hata, setHata] = useState('');
  const [bilgi, setBilgi] = useState('');
  const [yukleniyor, setYukleniyor] = useState(false);

  async function dogrula() {
    if (yukleniyor) return;
    setHata('');
    const token = digitsOnly(kod);
    if (token.length < 6) return setHata('SMS ile gelen kodu yaz.');
    setYukleniyor(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ phone: telefon, token, type: 'sms' });
      if (error) setHata(authErrorMessage(error));
    } catch (e) {
      setHata(errorToMessage(e));
    } finally {
      setYukleniyor(false);
    }
  }

  async function tekrarGonder() {
    setHata('');
    setBilgi('');
    try {
      const { error } = await supabase.auth.signInWithOtp({ phone: telefon });
      if (error) setHata(authErrorMessage(error));
      else setBilgi('Yeni kod gönderildi.');
    } catch (e) {
      setHata(errorToMessage(e));
    }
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
