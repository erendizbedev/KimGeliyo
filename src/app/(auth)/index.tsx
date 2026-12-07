import { router } from 'expo-router';

import { KarsilamaEkrani } from '@/components/giris';

export default function WelcomeScreen() {
  return (
    <KarsilamaEkrani
      onGirisYap={() => router.push('/giris')}
      onHesapOlustur={() => router.push('/kayit')}
      onTelefonla={() => router.push('/telefon')}
    />
  );
}
