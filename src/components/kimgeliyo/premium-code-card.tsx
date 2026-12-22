import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { formatPremiumCodeInput, isPremiumCodeComplete } from '@/lib/account-service';
import { dokunus } from '@/lib/dokunus';
import { errorToMessage } from '@/lib/errors';
import { accountService } from '@/lib/kimgeliyo-backend';

const CROWN = require('@/assets/images/menu-icons/crown.png');

/** Premium ekranında "Premium kodum var" kartı (tasarım: tasarim/premium-kod-v1). */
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
      <View style={[styles.card, styles.success]} accessibilityLiveRegion="polite" accessibilityRole="alert">
        <View style={styles.checkTile}>
          <Text style={styles.check}>✓</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.successTitle}>{until ? 'Premium açıldı.' : 'Premium açıldı. Ömür boyu senin!'}</Text>
          {until ? <Text style={styles.successSub}>{until} tarihine kadar tüm Premium özellikleri açık.</Text> : null}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.iconTile}>
          <Image source={CROWN} style={{ width: 20, height: 20 }} tintColor={Brand.yellow} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Premium kodum var</Text>
          <Text style={styles.sub}>Sana verilen tek kullanımlık kodu gir.</Text>
        </View>
      </View>
      <View style={styles.row}>
        <TextInput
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
        <Pressable
          onPress={submit}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityLabel="Kodu kullan"
          accessibilityState={{ disabled: !ready, busy }}
          style={({ pressed }) => [styles.button, !ready && { opacity: 0.45 }, pressed && { opacity: 0.8 }]}>
          {busy ? <ActivityIndicator color={Brand.black} /> : <Text style={styles.buttonText}>Kullan</Text>}
        </Pressable>
      </View>
      {error ? (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Text style={styles.hint}>Kod bir kez kullanılır. Büyük/küçük harf fark etmez.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Brand.premiumSurface,
    borderWidth: 1.5,
    borderColor: Brand.yellow,
    borderRadius: Kose.k16,
    padding: Bosluk.b16,
    gap: Bosluk.b12,
    marginTop: Bosluk.b16,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  iconTile: { width: 40, height: 40, borderRadius: Kose.k12, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  sub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b2 },
  row: { flexDirection: 'row', gap: Bosluk.b10 },
  input: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: Brand.line,
    borderRadius: Kose.k12,
    backgroundColor: Brand.surface,
    paddingHorizontal: Bosluk.b12,
    color: Brand.text,
    fontFamily: Platform.select({ android: 'monospace', ios: 'Menlo', default: 'monospace' }),
    fontSize: Yazi.metin,
    letterSpacing: 1,
  },
  button: { minWidth: 84, minHeight: 48, borderRadius: Kose.k12, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Bosluk.b14 },
  buttonText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.black },
  error: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.danger },
  hint: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  success: { backgroundColor: Brand.yellow, flexDirection: 'row', alignItems: 'center' },
  checkTile: { width: 40, height: 40, borderRadius: Kose.k12, backgroundColor: Brand.black, alignItems: 'center', justifyContent: 'center' },
  check: { color: Brand.yellow, fontSize: Yazi.bolum, fontFamily: BrandFonts.bodySemiBold },
  successTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.black },
  successSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.black, marginTop: Bosluk.b2 },
});
