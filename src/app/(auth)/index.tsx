import { router } from 'expo-router';

import { KarsilamaEkrani } from '@/components/giris';

/** Karşılama (Tasarım 44): iki karar, Üye ol (/kayit) ve Giriş yap (/giris). */
export default function WelcomeScreen() {
  return <KarsilamaEkrani onGiris={() => router.push('/giris')} onKayitOl={() => router.push('/kayit')} />;
}
