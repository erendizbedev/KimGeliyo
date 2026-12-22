import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { GradyanDugme, IkonKutu } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { formatPremiumCodeInput, isPremiumCodeComplete } from '@/lib/account-service';
import { dokunus } from '@/lib/dokunus';
import { errorToMessage } from '@/lib/errors';
import { accountService } from '@/lib/kimgeliyo-backend';

/** Premium kodu girişi: "Premium kodu" alt penceresinin içi (başlığı pencere verir). */
export function PremiumCodeCard({ onRedeemed }: { onRedeemed: () => Promise<void> | void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ expiresAt: number | null } | null>(null);

  const ready = isPremiumCodeComplete(code) && !busy;

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      const res = await accountService.redeemPremiumCode(code);
      setDone(res);
      dokunus('oldu');
      await onRedeemed();
    } catch (e) {
      dokunus('eksik');
      setError(errorToMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    const until = done.expiresAt ? new Date(done.expiresAt).toLocaleDateString('tr-TR') : null;
    return (
      <View style={styles.success} accessibilityLiveRegion="polite" accessibilityRole="alert">
        <IkonKutu ikon="circle-check" ton="nane" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.successTitle}>{until ? 'Premium açıldı' : 'Premium açıldı, ömür boyu senin!'}</Text>
          <Text style={styles.sub}>{until ? `${until} tarihine kadar tüm Premium özellikleri açık.` : 'Tüm Premium özelliklerini hemen kullanabilirsin.'}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.kart}>
      <Text style={styles.sub}>Sana verilen tek kullanımlık kodu yaz. Büyük küçük harf fark etmez.</Text>
      <TextInput
        testID="premium-kod-girdi"
        value={code}
        onChangeText={(t) => {
          setCode(formatPremiumCodeInput(t));
          setError(null);
        }}
        placeholder="KG-XXXX-XXXX-XXXX"
        placeholderTextColor={Brand.textMuted}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={17}
        returnKeyType="done"
        onSubmitEditing={submit}
        accessibilityLabel="Premium kodu"
        style={[styles.input, error ? { borderColor: Brand.danger } : null]}
      />
      {error ? (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <GradyanDugme testID="premium-kod-kullan" etiket="Kodu kullan" yukseklik={52} kapali={!isPremiumCodeComplete(code)} yukleniyor={busy} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  kart: { gap: Bosluk.b12 },
  sub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted },
  input: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: Brand.kenarGuclu,
    borderRadius: Kose.k16,
    backgroundColor: Brand.surfaceRaised,
    paddingHorizontal: Bosluk.b16,
    color: Brand.text,
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: Yazi.kart,
    letterSpacing: 1,
  },
  error: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 20, color: Brand.danger },
  success: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  successTitle: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
});
