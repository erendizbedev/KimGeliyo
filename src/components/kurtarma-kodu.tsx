import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/auth-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { Bosluk, Kose } from '@/constants/olcu';

export const KURTARMA_ACIKLAMA =
  'Bu kodu güvenli bir yere yaz. Şifreni unutursan yalnızca bu kodla sıfırlayabilirsin. Kod bir kez gösterilir.';

/**
 * "Kurtarma kodun": üye olunca, şifre sıfırlanınca ya da Ayarlar'dan yeni kod alınınca bir kez
 * gösterilir. Kod yalnızca bellekte durur; "Kaydettim" ile o da silinir. (Pano bağımlılığı
 * olmadığı için Kopyala düğmesi yok; kod seçilip kopyalanabilir.)
 */
export function KurtarmaKoduModal() {
  const { recoveryCode, dismissRecoveryCode } = useAuth();
  return (
    <Modal visible={!!recoveryCode} animationType="slide" onRequestClose={() => {}} statusBarTranslucent>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.title} accessibilityRole="header">
            Kurtarma kodun
          </Text>
          <Text style={styles.text}>{KURTARMA_ACIKLAMA}</Text>
          <View style={styles.box}>
            <Text testID="kurtarma-kodu" selectable style={styles.code} accessibilityLabel={`Kurtarma kodu: ${(recoveryCode ?? '').split('').join(' ')}`}>
              {recoveryCode}
            </Text>
          </View>
          <PrimaryButton testID="kurtarma-kaydettim" title="Kaydettim" onPress={dismissRecoveryCode} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Brand.black },
  scroll: { flexGrow: 1, padding: Bosluk.b24, justifyContent: 'center', gap: Bosluk.b20 },
  title: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: YaziSatir.baslik, letterSpacing: 0.3, color: Brand.text },
  text: { fontFamily: BrandFonts.body, fontSize: Yazi.vurgu, color: Brand.text, lineHeight: YaziSatir.vurgu },
  box: {
    borderWidth: 1.5,
    borderColor: Brand.line,
    borderRadius: Kose.k16,
    backgroundColor: Brand.surface,
    paddingVertical: Bosluk.b20,
    paddingHorizontal: Bosluk.b12,
    alignItems: 'center',
  },
  code: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, letterSpacing: 1.5, color: Brand.text, textAlign: 'center' },
});
