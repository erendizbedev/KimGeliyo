import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { PremiumCodeCard } from '@/components/kimgeliyo/premium-code-card';
import { Sheet } from '@/components/kimgeliyo/sheet';
import { BolumBasligi, CizgiDugme, GradyanDugme, GradyanKenarKart, Hap, IkonKutu, Kart, OkIsareti, SayfaBasligi } from '@/components/sevdigim';
import { Brand, BrandFonts, type PastelTon } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK, olcekli } from '@/lib/arayuz-olcegi';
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
import { Bosluk, Ikon, Kose, SAYFA_KENAR } from '@/constants/olcu';

/**
 * Ödeme açık mı? src/lib/premium.ts şimdilik yalnız `comingSoonProvider` ile çalışıyor (her deneme "yakında" döner);
 * `setPaymentProvider` ile gerçek sağlayıcı bağlandığında burası true yapılır, satın alma düğmesi açılır.
 */
const ODEME_ACIK: boolean = false;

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
    if (busy || !ODEME_ACIK) return;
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
    <Screen
      header={<AppHeader />}
      footer={
        premium.isPremium ? undefined : (
          <View style={{ gap: Bosluk.b10 }}>
            {notice ? (
              <Pressable onPress={() => setNotice(null)} accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.notice}>
                <Body style={{ color: Brand.text }}>{notice}</Body>
              </Pressable>
            ) : null}
            <GradyanDugme testID="premium-gec" etiket={ODEME_ACIK ? "Premium'a geç" : 'Yakında açılıyor'} ikon="crown" kapali={!ODEME_ACIK} yukleniyor={busy} onPress={buy} />
          </View>
        )
      }>
      <SayfaBasligi baslik="Premium" alt="Arkadaşlığın hakkını ver, daha çok buluş." />

      {premium.isPremium ? (
        <GradyanKenarKart style={styles.etkinKart} dolgu={Bosluk.b14} testID="premium-etkin">
          <View style={styles.active} accessibilityLiveRegion="polite">
            <Image source={CROWN} style={olcekli({ width: 32, height: 32 })} tintColor={Brand.seftali} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.activeText}>Premium üyesisin</Text>
              <Text style={styles.activeSub}>
                {premium.source === 'code'
                  ? 'Premium kodunla açıldı. Aşağıdakilerin hepsi senin.'
                  : premium.source === 'test'
                    ? 'Test hesabı: tüm Premium özellikleri açık, sınırsız etkinlik.'
                    : 'Teşekkürler! Aşağıdakilerin hepsi senin.'}
              </Text>
            </View>
          </View>
        </GradyanKenarKart>
      ) : null}

      <Kart dolgu={Bosluk.b4}>
        {PREMIUM_FEATURES.map((f, i) => (
          <Pressable
            key={f.title}
            onPress={() => setFeatureOpen(f.title)}
            accessibilityRole="button"
            accessibilityLabel={f.title}
            accessibilityHint="Ayrıntıyı gösterir"
            style={({ pressed }) => [styles.feature, i > 0 && styles.featureCizgi, pressed && { opacity: 0.75 }]}>
            <IkonKutu ikon={FEATURE_ICONS[i] ?? 'star'} ton={FEATURE_TONS[i % FEATURE_TONS.length]} boyut={40} />
            <Text style={styles.featureTitle}>
              {f.title}
            </Text>
            <OkIsareti />
          </Pressable>
        ))}
      </Kart>

      {premium.isPremium ? null : (
        <>
          <View style={styles.planBaslik}>
            <View style={{ flex: 1 }}>
              <BolumBasligi baslik={ODEME_ACIK ? 'Planını seç' : 'Planlar'} />
            </View>
            {ODEME_ACIK ? null : <Hap testID="premium-yakinda" etiket="Yakında" ton="seftali" style={styles.yakinda} />}
          </View>
          <View style={styles.plans} accessibilityRole="radiogroup">
            {planlar.map((p) => {
              const on = p.id === selected;
              const icerik = (
                <>
                  <View style={styles.planHead}>
                    <Text style={styles.planTitle}>{p.title}</Text>
                    <View style={[styles.radio, on && styles.radioOn]}>{on ? <Icon name="check" size={Ikon.kucuk * ETKIN_OLCEK} strokeWidth={3} color={Brand.koyuYazi} /> : null}</View>
                  </View>
                  {p.id === 'yearly' && savings > 0 ? <Hap etiket={`%${savings} kazançlı`} ton="nane" /> : <View style={styles.saveBos} />}
                  <Text style={styles.price} numberOfLines={1} adjustsFontSizeToFit>
                    {formatTry(p.price).replace('₺', '')}
                    <Text style={styles.per}> TL/{p.period}</Text>
                  </Text>
                  <Text style={styles.planSub}>
                    {p.id === 'yearly' ? `Ayda ${formatTry(yearlyPerMonth()).replace('₺', '')} TL` : 'İstediğin an bırak'}
                  </Text>
                </>
              );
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
                  style={({ pressed }) => [styles.planDis, pressed && !on && { opacity: 0.8 }]}>
                  <View style={[styles.plan, styles.planIc, on && styles.planSecili]}>{icerik}</View>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {!premium.isPremium ? (
        <>
          {ODEME_ACIK ? null : <Text style={styles.planNot}>Ödeme henüz kapalı, senden ücret alınmaz. Fiyatlar açılışta değişebilir.</Text>}
          <CizgiDugme testID="premium-kod-ac" etiket="Premium kodun var mı?" yukseklik={52} ikon="key-round" ikonRengi={Brand.lavanta} onPress={() => setCodeOpen(true)} style={styles.kodDugme} />
        </>
      ) : null}

      <Sheet visible={codeOpen} title="Premium kodu" onClose={() => setCodeOpen(false)}>
        <View style={styles.pencere}>
          <PremiumCodeCard
            onRedeemed={async () => {
              setNotice(null);
              await refreshPremium();
            }}
          />
        </View>
      </Sheet>

      <Sheet visible={!!detay} title={detay?.title ?? ''} onClose={() => setFeatureOpen(null)}>
        <Text style={[styles.pencere, styles.pencereYazi]}>{detay?.text ?? ''}</Text>
      </Sheet>
    </Screen>
  );
}

const FEATURE_ICONS: IconName[] = ['users', 'sparkles', 'star', 'gem', 'calendar-days'];
const FEATURE_TONS: PastelTon[] = ['lavanta', 'seftali', 'nane', 'pembe', 'mavi'];

const styles = StyleSheet.create({
  feature: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 54, paddingHorizontal: Bosluk.b10, paddingVertical: Bosluk.b6 },
  featureCizgi: { borderTopWidth: 1, borderTopColor: Brand.line },
  featureTitle: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  etkinKart: { marginBottom: Bosluk.b10 },
  planBaslik: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10 },
  /** BolumBasligi'nin üst boşluğu alttan fazla: hap başlık yazısıyla aynı hizada dursun. */
  yakinda: { alignSelf: 'center', marginTop: Bosluk.b8 },
  planNot: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, marginTop: Bosluk.b10 },
  kodDugme: { marginTop: Bosluk.b12 },
  pencere: { paddingHorizontal: SAYFA_KENAR, paddingBottom: Bosluk.b12 },
  pencereYazi: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.text },
  plans: { flexDirection: 'row', gap: Bosluk.b10 },
  planDis: { flex: 1 },
  plan: { flex: 1, backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: Kose.k24, padding: Bosluk.b14 + 1.5 },
  planIc: { gap: Bosluk.b6 },
  planHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  planTitle: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  radio: { width: 24, height: 24, borderRadius: Kose.k12, borderWidth: 1.5, borderColor: Brand.kenarGuclu, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: Brand.lavanta, backgroundColor: Brand.lavanta },
  /** Seçili plan: sade lavanta kenar + koyu lavanta zemin (gradyan yalnız ana düğmede). */
  planSecili: { borderColor: Brand.lavanta, borderWidth: 2, padding: Bosluk.b14 + 0.5, backgroundColor: Brand.lavantaZemin },
  saveBos: { height: 30 },
  price: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfa + 2, color: Brand.text },
  per: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  planSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  active: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  activeText: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.text },
  activeSub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, marginTop: Bosluk.b2 },
  notice: { borderWidth: 1.5, borderColor: Brand.seftali, borderRadius: Kose.k20, padding: Bosluk.b14, backgroundColor: Brand.seftaliZemin },
});
