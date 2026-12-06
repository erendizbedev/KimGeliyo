import { router } from 'expo-router';
import { Alert } from 'react-native';

import { KarsilamaEkrani } from '@/components/giris';
import { isSupabaseConfigured } from '@/lib/supabase';

export default function WelcomeScreen() {
  function git(yol: '/giris' | '/kayit' | '/telefon') {
    if (!isSupabaseConfigured) {
      Alert.alert('Sunucu ayarlanmamış', "Sunucu ayarları bu APK'ya eklenmemiş. Üyelik çalışmaz.");
    }
    router.push(yol);
  }

  return (
    <KarsilamaEkrani
      onGirisYap={() => git('/giris')}
      onHesapOlustur={() => git('/kayit')}
      onTelefonla={() => git('/telefon')}
    />
  );
}
