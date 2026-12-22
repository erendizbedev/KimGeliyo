import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, Label, Screen } from '@/components/drawer/brand-ui';
import { DugmeIkonu } from '@/components/drawer/sevdigim-ikon';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { PremiumCodeCard } from '@/components/kimgeliyo/premium-code-card';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { Sheet } from '@/components/kimgeliyo/sheet';
import { GradyanDugme, GradyanKenarKart, Hap, IkonKutu, Kart, SayfaBasligi } from '@/components/sevdigim';
import { Brand, BrandFonts, TOUCH_MIN, type PastelTon } from '@/constants/brand';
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
import { dokunus } from '@/lib/dokunus';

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
      if (res.status === 'not_available') {
        dokunus('eksik');
        setNotice(res.message);
      }
      else if (res.status === 'success') {
        // Ödeme sağlayıcısı onaylayınca Premium sunucuda bu hesaba yazılır; durum sunucudan yeniden okunur.
        await refreshPremium();
        setNotice('Premium açıldı. Hoş geldin!');
        dokunus('oldu');
      }
      else setNotice(null);
    } catch {
      dokunus('eksik');
      setNotice('Şu an işlem yapılamadı. Biraz sonra tekrar dene.');
    } finally {
      setBusy(false);
    }
  };

  const planlar = [...PREMIUM_PLANS].sort((a, b) => Number(b.id === 'yearly') - Number(a.id === 'yearly'));
  const detay = PREMIUM_FEATURES.find((f) => f.title === featureOpen) ?? null;

  return (
    <Screen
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
              <GradyanDugme testID="premium-gec" etiket="Premium'a geç" ikon={<DugmeIkonu ad="crown" />} yukleniyor={busy} onPress={buy} />
            </View>
          )}
          <SiteYazisi />
        </>
      }>
      <SayfaBasligi baslik="Premium" alt="Arkadaşlığın hakkını ver, daha çok buluş." />

      <Kart dolgu={Bosluk.b6}>
        {PREMIUM_FEATURES.map((f, i) => (
          <Pressable
            key={f.title}
            onPress={() => setFeatureOpen(f.title)}
            accessibilityRole="button"
            accessibilityLabel={f.title}
            accessibilityHint="Ayrıntıyı gösterir"
            style={({ pressed }) => [styles.feature, i > 0 && styles.featureCizgi, pressed && { opacity: 0.75 }]}>
            <IkonKutu ikon={FEATURE_ICONS[i] ?? 'star'} ton={FEATURE_TONS[i % FEATURE_TONS.length]} boyut={44} />
            <Text style={styles.featureTitle} numberOfLines={1}>
              {f.title}
            </Text>
            <Icon name="info" size={20} color={Brand.textMuted} />
          </Pressable>
        ))}
      </Kart>

      {premium.isPremium ? (
        <GradyanKenarKart style={{ marginTop: Bosluk.b20 }} testID="premium-etkin">
          <View style={styles.active} accessibilityLiveRegion="polite">
          <Image source={CROWN} style={{ width: 28, height: 28 }} tintColor={Brand.seftali} />
          <View style={{ flex: 1 }}>
            <Text style={styles.activeText}>Premium üyesisin. Teşekkürler!</Text>
            {premium.source === 'code' ? <Text style={styles.activeSub}>Premium kodunla açıldı.</Text> : null}
            {premium.source === 'test' ? (
              <Text style={styles.activeSub}>Test hesabı: tüm Premium özellikleri açık, sınırsız etkinlik.</Text>
            ) : null}
          </View>
          </View>
        </GradyanKenarKart>
      ) : (
        <>
          <Text style={styles.planHeader}>Planını seç</Text>
          <View style={styles.plans} accessibilityRole="radiogroup">
            {planlar.map((p) => {
              const on = p.id === selected;
              const icerik = (
                <>
                  <View style={styles.planHead}>
                    <Text style={styles.planTitle}>{p.title}</Text>
                    <View style={[styles.radio, on && styles.radioOn]}>{on ? <Icon name="check" size={14} strokeWidth={3} color={Brand.koyuYazi} /> : null}</View>
                  </View>
                  {p.id === 'yearly' && savings > 0 ? <Hap etiket={`%${savings} kazançlı`} ton="nane" /> : <View style={styles.saveBos} />}
                  <Text style={styles.price} numberOfLines={1} adjustsFontSizeToFit>
                    {formatTry(p.price).replace('₺', '')}
                    <Text style={styles.per}> TL/{p.period}</Text>
                  </Text>
                  <Text style={styles.planSub} numberOfLines={1}>
                    {p.id === 'yearly' ? `Ayda ${formatTry(yearlyPerMonth()).replace('₺', '')} TL` : 'İstediğin an bırak'}
                  </Text>
                </>
              );
              return (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    dokunus('hafif');
                    setSelected(p.id);
                    setNotice(null);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${p.title} plan, ${formatTry(p.price)} / ${p.period}`}
                  style={({ pressed }) => [styles.planDis, pressed && !on && { opacity: 0.8 }]}>
                  <View style={[styles.plan, styles.planIc, on && styles.planSecili]}>{icerik}</View>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {!premium.isPremium ? (
        <Pressable testID="premium-kod-ac" onPress={() => setCodeOpen(true)} accessibilityRole="button" accessibilityLabel="Premium kodun var mı? Kodu gir" style={styles.codeLink}>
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
const FEATURE_TONS: PastelTon[] = ['lavanta', 'seftali', 'nane', 'pembe', 'mavi'];

const styles = StyleSheet.create({
  feature: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, minHeight: 64, paddingHorizontal: Bosluk.b10, paddingVertical: Bosluk.b8 },
  featureCizgi: { borderTopWidth: 1, borderTopColor: Brand.line },
  featureTitle: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart + 1, color: Brand.text },
  planHeader: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum + 2, color: Brand.text, marginTop: Bosluk.b20, marginBottom: Bosluk.b12 },
  plans: { flexDirection: 'row', gap: Bosluk.b12 },
  planDis: { flex: 1 },
  plan: { flex: 1, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: Kose.k24, padding: Bosluk.b14 + 1.5 },
  planIc: { gap: Bosluk.b8 },
  planHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  planTitle: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.text },
  radio: { width: 24, height: 24, borderRadius: Kose.k12, borderWidth: 1.5, borderColor: Brand.kenarGuclu, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: Brand.lavanta, backgroundColor: Brand.lavanta },
  /** Seçili plan: sade lavanta kenar + koyu lavanta zemin (gradyan yalnız ana düğmede). */
  planSecili: { borderColor: Brand.lavanta, borderWidth: 2, padding: Bosluk.b14 + 0.5, backgroundColor: Brand.lavantaZemin },
  saveBos: { height: 32 },
  price: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfa + 2, color: Brand.text },
  per: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  planSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  codeLink: { alignSelf: 'center', minHeight: TOUCH_MIN, justifyContent: 'center', marginTop: Bosluk.b12 },
  codeLinkText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.lavanta, textDecorationLine: 'underline' },
  active: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  activeText: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.text },
  activeSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b2 },
  notice: { borderWidth: 1.5, borderColor: Brand.seftali, borderRadius: Kose.k20, padding: Bosluk.b14, backgroundColor: Brand.seftaliZemin },
});
