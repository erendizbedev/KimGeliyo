import { router } from 'expo-router';

import { KarsilamaEkrani } from '@/components/giris';

export default function WelcomeScreen() {
  return (
    <KarsilamaEkrani
      onKayitOl={() => router.push('/kayit')}
      onSifremiUnuttum={() => router.push('/sifremi-unuttum')}
    />
  );
}
