import { router } from 'expo-router';

import { KarsilamaEkrani } from '@/components/giris';

/** Karşılama (Tasarım 44): giriş formu tek dokunuşla (/giris). */
export default function WelcomeScreen() {
  return (
    <KarsilamaEkrani
      onGiris={() => router.push('/giris')}
      onTelefon={() => router.push('/telefon')}
      onKayitOl={() => router.push('/kayit')}
      onSifremiUnuttum={() => router.push('/sifremi-unuttum')}
    />
  );
}
