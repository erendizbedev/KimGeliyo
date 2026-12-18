import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H1, Label, PrimaryButton, Screen } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { PremiumCodeCard } from '@/components/kimgeliyo/premium-code-card';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { Sheet } from '@/components/kimgeliyo/sheet';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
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
  // Kod alt sayfada; kullanılınca ekran Premium'a döner, alt sayfadaki başarı kartı yine görünür.
  const [codeOpen, setCodeOpen] = useState(false);
  const [featureOpen, setFeatureOpen] = useState<string | null>(null);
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

  const planlar = [...PREMIUM_PLANS].sort((a, b) => Number(b.id === 'yearly') - Number(a.id === 'yearly'));
  const detay = PREMIUM_FEATURES.find((f) => f.title === featureOpen) ?? null;

  return (
    <Screen sigdir
      header={<AppHeader />}
      footer={
        <>
          {premium.isPremium ? null : (
            <View style={{ gap: Bosluk.b10 }}>
              {notice ? (
                <Pressable onPress={() => setNotice(null)} accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.notice}>
                  <Label>Yakında</Label>
                  <Body style={{ color: Brand.text, marginTop: Bosluk.b4 }}>{notice}</Body>
                </Pressable>
              ) : null}
              <PrimaryButton label="Premium'a geç" icon={CROWN} onPress={buy} />
            </View>
          )}
          <SiteYazisi />
        </>
      }>
      <H1 accent="daha çok buluş." sari ikiSatir>
        Arkadaşlığın hakkını ver,
      </H1>

      <View style={styles.features}>
        {PREMIUM_FEATURES.map((f, i) => (
          <Pressable
            key={f.title}
            onPress={() => setFeatureOpen(f.title)}
            accessibilityRole="button"
            accessibilityHint="Ayrıntıyı gösterir"
            style={({ pressed }) => [styles.feature, pressed && { opacity: 0.75 }]}>
            <View style={styles.featureIcon}>
              <Icon name={FEATURE_ICONS[i] ?? 'star'} size={20} color={Brand.yellow} />
            </View>
            <Text style={styles.featureTitle} numberOfLines={1}>
              {f.title}
            </Text>
            <Icon name="info" size={18} color={Brand.textFaint} />
          </Pressable>
        ))}
      </View>

      {premium.isPremium ? (
        <View style={styles.active} accessibilityLiveRegion="polite" testID="premium-etkin">
          <Image source={CROWN} style={{ width: 24, height: 24 }} tintColor={Brand.yellow} />
          <View style={{ flex: 1 }}>
            <Text style={styles.activeText}>Premium üyesisin. Teşekkürler!</Text>
            {premium.source === 'code' ? <Text style={styles.activeSub}>Premium kodunla açıldı.</Text> : null}
            {premium.source === 'test' ? (
              <Text style={styles.activeSub}>Test hesabı: tüm Premium özellikleri açık, sınırsız etkinlik.</Text>
            ) : null}
          </View>
        </View>
      ) : (
        <>
          <Text style={styles.planHeader}>Planını seç</Text>
          <View style={styles.plans} accessibilityRole="radiogroup">
            {planlar.map((p) => {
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
                  <View style={styles.planHead}>
                    <Text style={styles.planTitle}>{p.title}</Text>
                    <View style={[styles.radio, on && styles.radioOn]}>{on ? <Icon name="check" size={14} strokeWidth={3} color={Brand.onAccent} /> : null}</View>
                  </View>
                  {p.id === 'yearly' && savings > 0 ? (
                    <Text style={styles.save}>%{savings} kazançlı</Text>
                  ) : (
                    <View style={styles.saveBos} />
                  )}
                  <Text style={styles.price} numberOfLines={1} adjustsFontSizeToFit>
                    {formatTry(p.price).replace('₺', '')}
                    <Text style={styles.per}> TL/{p.period}</Text>
                  </Text>
                  <Text style={styles.planSub} numberOfLines={1}>
                    {p.id === 'yearly' ? `Ayda ${formatTry(yearlyPerMonth()).replace('₺', '')} TL` : 'İstediğin an bırak'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {!premium.isPremium ? (
        <Pressable testID="premium-kod-ac" onPress={() => setCodeOpen(true)} accessibilityRole="button" style={styles.codeLink}>
          <Text style={styles.codeLinkText}>Premium kodun var mı?</Text>
        </Pressable>
      ) : null}

      <Sheet visible={codeOpen} title="Premium kodu" onClose={() => setCodeOpen(false)}>
        <View style={{ paddingHorizontal: Bosluk.b20 }}>
          <PremiumCodeCard
            onRedeemed={async () => {
              setNotice(null);
              await refreshPremium();
            }}
          />
        </View>
      </Sheet>

      <Sheet visible={!!detay} title={detay?.title ?? ''} onClose={() => setFeatureOpen(null)}>
        <Body style={{ paddingHorizontal: Bosluk.b20, paddingBottom: Bosluk.b12 }}>{detay?.text ?? ''}</Body>
      </Sheet>
    </Screen>
  );
}

const FEATURE_ICONS: IconName[] = ['users', 'sparkles', 'star', 'gem', 'calendar-days'];

const styles = StyleSheet.create({
  features: { marginTop: Bosluk.b16 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, minHeight: 44 },
  featureIcon: { width: 32, height: 32, borderRadius: Kose.k16, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  featureTitle: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, color: Brand.text },
  planHeader: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, color: Brand.textMuted, marginTop: Bosluk.b16, marginBottom: Bosluk.b10 },
  plans: { flexDirection: 'row', gap: Bosluk.b12 },
  plan: {
    flex: 1,
    backgroundColor: Brand.surface,
    borderWidth: 1.5,
    borderColor: Brand.line,
    borderRadius: Kose.k20,
    padding: Bosluk.b14,
    gap: Bosluk.b6,
  },
  planOn: { borderColor: Brand.yellow, borderWidth: 2, backgroundColor: Brand.surfaceRaised },
  planHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  planTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: Brand.textMuted, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: Brand.yellow, backgroundColor: Brand.yellow },
  save: {
    alignSelf: 'flex-start',
    fontFamily: BrandFonts.bodyMedium,
    fontSize: Yazi.kucuk,
    color: Brand.yellow,
    backgroundColor: Brand.yellowSoft,
    paddingHorizontal: Bosluk.b10,
    paddingVertical: 3,
    borderRadius: Kose.tam,
    overflow: 'hidden',
  },
  saveBos: { height: 21 },
  price: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.sayfa, color: Brand.text },
  per: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  planSub: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  codeLink: { alignSelf: 'center', minHeight: TOUCH_MIN, justifyContent: 'center', marginTop: Bosluk.b8 },
  codeLinkText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, color: Brand.textMuted, textDecorationLine: 'underline' },
  active: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b12,
    marginTop: Bosluk.b20,
    backgroundColor: Brand.surfaceRaised,
    borderLeftWidth: 4,
    borderLeftColor: Brand.yellow,
    borderRadius: Kose.k20,
    padding: Bosluk.b18,
  },
  activeText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  activeSub: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, color: Brand.textMuted, marginTop: Bosluk.b2 },
  notice: { borderWidth: 1.5, borderColor: Brand.yellow, borderRadius: Kose.k16, padding: Bosluk.b14, backgroundColor: Brand.premiumSurface },
});
