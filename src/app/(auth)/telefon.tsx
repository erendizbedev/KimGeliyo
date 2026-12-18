import { router } from 'expo-router';
import { Alert } from 'react-native';

import { TelefonGirisEkrani } from '@/components/giris';

export default function PhoneSignInScreen() {
  function kodGonder() {
    Alert.alert('Henüz açık değil', 'Telefonla giriş henüz açık değil. Şimdilik kullanıcı adı ve şifre ile giriş yapabilirsin.');
  }

  return (
    <TelefonGirisEkrani
      onGeri={() => router.back()}
      onKodGonder={kodGonder}
      onHesapOlustur={() => router.replace('/kayit')}
      onKullaniciAdiyla={() => router.replace('/giris')}
    />
  );
}
