import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { TelefonGirisEkrani } from '@/components/giris';
import { supabase } from '@/lib/supabase';

export default function PhoneSignInScreen() {
  const [gonderiliyor, setGonderiliyor] = useState(false);

  async function kodGonder(telefon: string) {
    setGonderiliyor(true);
    const { error } = await supabase.auth.signInWithOtp({ phone: telefon });
    setGonderiliyor(false);
    if (error) {
      const msg = (error.message ?? '').toLowerCase();
      const kapali = msg.includes('provider') || msg.includes('disabled') || msg.includes('unsupported');
      Alert.alert(
        'Kod gönderilemedi',
        kapali
          ? 'Telefonla giriş henüz açık değil. Şimdilik e-posta ile giriş yapabilirsin.'
          : error.message,
      );
      return;
    }
    router.push({ pathname: '/telefon-dogrula', params: { telefon } });
  }

  return (
    <TelefonGirisEkrani
      onGeri={() => router.back()}
      onKodGonder={kodGonder}
      onHesapOlustur={() => router.replace('/kayit')}
      gonderiliyor={gonderiliyor}
    />
  );
}
