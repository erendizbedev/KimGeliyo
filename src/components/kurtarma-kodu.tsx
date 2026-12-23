import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthSus, PrimaryButton } from '@/components/auth-ui';
import { AuroraArkaPlan, CizgiDugme, Kart } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, SAYFA_KENAR } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { dokunus } from '@/lib/dokunus';

export const KURTARMA_ACIKLAMA =
  'Bu kodu güvenli bir yere yaz. Şifreni unutursan yalnızca bu kodla sıfırlayabilirsin. Kod bir kez gösterilir.';

/**
 * "Kurtarma kodun": üye olunca, şifre sıfırlanınca ya da Ayarlar'dan yeni kod alınınca bir kez
 * gösterilir. Kod yalnızca bellekte durur; "Kaydettim" ile o da silinir. Kopyala düğmesi kodu panoya koyar.
 */
export function KurtarmaKoduModal() {
  const { recoveryCode, dismissRecoveryCode } = useAuth();
  const [kopyalanan, setKopyalanan] = useState<string | null>(null);
  const kopyalandi = !!recoveryCode && kopyalanan === recoveryCode;

  async function kopyala() {
    if (!recoveryCode) return;
    try {
      await Clipboard.setStringAsync(recoveryCode);
      setKopyalanan(recoveryCode);
      dokunus('tamam');
    } catch {
      // Pano kullanılamıyorsa kod yine seçilip kopyalanabilir.
    }
  }

  function kaydettim() {
    setKopyalanan(null);
    dismissRecoveryCode();
  }

  return (
    <Modal visible={!!recoveryCode} animationType="slide" onRequestClose={() => {}} statusBarTranslucent>
      <SafeAreaView style={styles.safe}>
        <AuroraArkaPlan />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.ust}>
            <AuthSus ikon="key-round" boyut={112} />
            <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={1.15}>
              Kurtarma kodun
            </Text>
            <Text style={styles.text} maxFontSizeMultiplier={1.3}>
              {KURTARMA_ACIKLAMA}
            </Text>
          </View>
          <Kart style={styles.box}>
            <Text testID="kurtarma-kodu" selectable numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.code} maxFontSizeMultiplier={1.3} accessibilityLabel={`Kurtarma kodu: ${(recoveryCode ?? '').split('').join(' ')}`}>
              {recoveryCode}
            </Text>
          </Kart>
          <View style={styles.dugmeler}>
            <CizgiDugme
              testID="kurtarma-kopyala"
              etiket={kopyalandi ? 'Kopyalandı' : 'Kodu kopyala'}
              ikon={kopyalandi ? 'check' : 'copy'}
              ikonRengi={kopyalandi ? Brand.nane : Brand.lavanta}
              onPress={() => void kopyala()}
            />
            <PrimaryButton testID="kurtarma-kaydettim" title="Kaydettim" onPress={kaydettim} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Brand.black },
  scroll: { flexGrow: 1, paddingHorizontal: SAYFA_KENAR, paddingVertical: Bosluk.b24, justifyContent: 'center', gap: Bosluk.b20 },
  ust: { alignItems: 'center', gap: Bosluk.b10 },
  title: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfaBaslik, lineHeight: 36, letterSpacing: -0.6, color: Brand.text, textAlign: 'center' },
  text: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.textMuted, textAlign: 'center' },
  box: { alignItems: 'center', borderColor: Brand.lavanta },
  code: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfa, lineHeight: 30, letterSpacing: 1.5, color: Brand.text, textAlign: 'center' },
  dugmeler: { gap: Bosluk.b10 },
});
