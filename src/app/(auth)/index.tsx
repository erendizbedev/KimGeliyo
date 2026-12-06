// Geçici karşılama ekranı. Onaylanan "Aralık kapı" giriş tasarımı kodlanınca bu dosya onunla değişecek.
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Brand, InfoText, PrimaryButton } from '@/components/auth-ui';
import { isSupabaseConfigured } from '@/lib/supabase';

export default function WelcomeScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.hero}>
        <Text style={styles.word}>KİM</Text>
        <Text style={styles.word}>GELİ</Text>
        <Text style={[styles.word, { color: Brand.yellow }]}>YO?</Text>
      </View>
      <View style={styles.actions}>
        {!isSupabaseConfigured ? (
          <InfoText>Sunucu ayarları bu APK'ya eklenmemiş. Üyelik çalışmaz.</InfoText>
        ) : null}
        <PrimaryButton title="Hesap oluştur" onPress={() => router.push('/kayit')} />
        <PrimaryButton title="Giriş yap" variant="outline" onPress={() => router.push('/giris')} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Brand.black, padding: 24 },
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  word: { fontFamily: Brand.display, fontSize: 88, lineHeight: 96, color: Brand.cream, letterSpacing: 2 },
  actions: { gap: 12, paddingBottom: 16 },
});
