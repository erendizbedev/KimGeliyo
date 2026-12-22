import { router } from 'expo-router';

import { TelefonGirisEkrani } from '@/components/giris';

/** Telefonla giriş henüz açık değil: `onKodGonder` verilmediği için ekran formu değil "Yakında" halini gösterir. */
export default function PhoneSignInScreen() {
  return (
    <TelefonGirisEkrani
      onGeri={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      onKullaniciAdiyla={() => router.replace('/giris')}
      onUyeOl={() => router.replace('/kayit')}
    />
  );
}
