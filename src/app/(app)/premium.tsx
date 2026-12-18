import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H1, H2, Label, PrimaryButton, Screen } from '@/components/drawer/brand-ui';
import { PremiumCodeCard } from '@/components/kimgeliyo/premium-code-card';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import {
  PREMIUM_FEATURES,
  PREMIUM_PLANS,
  formatTry,
  startPremiumPurchase,
  yearlyPerMonth,
  yearlySavingsPercent,
  type PlanId,
} from '@/lib/premium';
import { Bosluk, Kose } from '@/constants/olcu';

const CROWN = require('@/assets/images/menu-icons/crown.png');

export default function PremiumScreen() {
  const [selected, setSelected] = useState<PlanId>('yearly');
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Kod kullanılınca ekran Premium'a döner; başarı kartı yine görünsün.
  const [codeUsed, setCodeUsed] = useState(false);
  const { premium, refreshPremium } = useKimGeliyo();
  // Premium durumu sunucudan (GET /me/entitlement) okunur.
  useFocusEffect(
    useCallback(() => {
      void refreshPremium();
    }, [refreshPremium]),
  );
  const savings = yearlySavingsPercent();

  const buy = async () => {
    if (busy) return;
    const plan = PREMIUM_PLANS.find((p) => p.id === selected);
    if (!plan) return;
    setBusy(true);
    try {
      const res = await startPremiumPurchase(plan);
      if (res.status === 'not_available') setNotice(res.message);
      else if (res.status === 'success') {
        // Ödeme sağlayıcısı onaylayınca Premium sunucuda bu hesaba yazılır; durum sunucudan yeniden okunur.
        await refreshPremium();
        setNotice('Premium açıldı. Hoş geldin!');
      }
      else setNotice(null);
    } catch {
      setNotice('Şu an işlem yapılamadı. Biraz sonra tekrar dene.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      header={<AppHeader />}
      footer={
        premium.isPremium ? undefined : (
          <View style={{ gap: Bosluk.b10 }}>
          {notice ? (
            <Pressable onPress={() => setNotice(null)} accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.notice}>
              <Label>Yakında</Label>
              <Body style={{ color: Brand.text, marginTop: Bosluk.b4 }}>{notice}</Body>
            </Pressable>
          ) : null}
          <PrimaryButton label="Premium'a geç" icon={CROWN} onPress={buy} />
          </View>
        )
      }>
      <View style={styles.hero}>
        <Image source={CROWN} style={{ width: 40, height: 40 }} tintColor={Brand.yellow} />
      </View>
      {premium.isPremium ? (
        <View style={styles.active} accessibilityLiveRegion="polite">
          <Image source={CROWN} style={{ width: 20, height: 20 }} tintColor={Brand.black} />
          <View style={{ flex: 1 }}>
            <Text style={styles.activeText}>Premium üyesisin. Teşekkürler!</Text>
            {premium.source === 'code' ? <Text style={styles.activeSub}>Premium kodunla açıldı.</Text> : null}
            {premium.source === 'test' ? (
              <Text style={styles.activeSub}>Test hesabı: tüm Premium özellikleri açık, sınırsız etkinlik.</Text>
            ) : null}
          </View>
        </View>
      ) : null}
      <H1 accent="daha çok buluş.">Arkadaşlığın hakkını ver,</H1>
      <Body lead>
        Kim Geliyo ücretsiz. Premium ise buluşmaları sık kuran, kalabalığı toplayan, bağlarına sahip çıkan senin gibiler için.
      </Body>

      <H2>Neler kazanırsın?</H2>
      {PREMIUM_FEATURES.map((f) => (
        <View key={f.title} style={styles.feature}>
          <View style={styles.dot} />
          <View style={{ flex: 1 }}>
            <Text style={styles.featureTitle}>{f.title}</Text>
            <Body style={{ fontSize: Yazi.govde, lineHeight: YaziSatir.govde }}>{f.text}</Body>
          </View>
        </View>
      ))}

      {premium.isPremium ? null : <H2>Planını seç</H2>}
      {premium.isPremium ? null : (
      <View style={{ gap: Bosluk.b12 }} accessibilityRole="radiogroup">
        {PREMIUM_PLANS.map((p) => {
          const on = p.id === selected;
          return (
            <Pressable
              key={p.id}
              onPress={() => {
                setSelected(p.id);
                setNotice(null);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${p.title} plan, ${formatTry(p.price)} / ${p.period}`}
              style={({ pressed }) => [styles.plan, on && styles.planOn, pressed && !on && { backgroundColor: Brand.surfaceRaised }]}>
              <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>
              <View style={{ flex: 1 }}>
                <View style={styles.planHead}>
                  <Text style={styles.planTitle}>{p.title}</Text>
                  {p.id === 'yearly' && savings > 0 ? <Text style={styles.save}>%{savings} kazançlı</Text> : null}
                </View>
                <Text style={styles.price}>
                  {formatTry(p.price)}
                  <Text style={styles.per}> / {p.period}</Text>
                </Text>
                <Text style={styles.planSub}>
                  {p.id === 'yearly' ? `Aylık ${formatTry(yearlyPerMonth())}'e gelir.` : 'İstediğin zaman bırak.'}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      )}
      {!premium.isPremium || codeUsed ? (
        <PremiumCodeCard
          onRedeemed={async () => {
            setCodeUsed(true);
            setNotice(null);
            await refreshPremium();
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    width: 72,
    height: 72,
    borderRadius: Kose.k16,
    backgroundColor: Brand.yellowSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Bosluk.b8,
    marginBottom: Bosluk.b18,
  },
  feature: { flexDirection: 'row', gap: Bosluk.b14, paddingVertical: Bosluk.b12, borderBottomWidth: 1, borderBottomColor: Brand.line },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Brand.yellow, marginTop: 7 },
  featureTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.text, marginBottom: Bosluk.b4 },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b16,
    backgroundColor: Brand.surface,
    borderWidth: 1.5,
    borderColor: Brand.line,
    borderRadius: Kose.k16,
    padding: Bosluk.b18,
  },
  planOn: { borderColor: Brand.yellow, borderWidth: 2, backgroundColor: Brand.surfaceRaised },
  radio: { width: 24, height: 24, borderRadius: Kose.k12, borderWidth: 2, borderColor: Brand.textMuted, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: Brand.yellow },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: Brand.yellow },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10 },
  planTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.altBaslik, color: Brand.text },
  save: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: Yazi.kucuk,
    color: Brand.black,
    backgroundColor: Brand.yellow,
    paddingHorizontal: Bosluk.b8,
    paddingVertical: 3,
    borderRadius: Kose.tam,
    overflow: 'hidden',
  },
  price: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, color: Brand.yellow, marginTop: Bosluk.b4 },
  per: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textMuted },
  planSub: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textMuted, marginTop: Bosluk.b2 },
  active: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b10,
    backgroundColor: Brand.yellow,
    borderRadius: Kose.k12,
    paddingHorizontal: Bosluk.b14,
    paddingVertical: Bosluk.b10,
    marginBottom: Bosluk.b14,
  },
  activeText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.black },
  activeSub: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.black, marginTop: Bosluk.b2 },
  notice: { borderWidth: 1.5, borderColor: Brand.yellow, borderRadius: Kose.k16, padding: Bosluk.b14, backgroundColor: Brand.premiumSurface },
});
