import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorText, InfoText } from '@/components/auth-ui';
import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { SagOk, SevdigimIkon, TonluIkonKutu, type SevdigimIkonAdi } from '@/components/drawer/sevdigim-ikon';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { GradyanToggle, SayfaBasligi } from '@/components/sevdigim';
import { confirmAction } from '@/components/takip/onay';
import { Brand, BrandFonts, PASTEL_TON, type PastelTon } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { PRIVACY_HINTS, PRIVACY_LABELS, PRIVACY_LEVELS, type ProfilePrivacy } from '@/lib/follow-service';
import { sesCal } from '@/lib/ses';
import { useUygulamaSesleri } from '@/lib/use-ses-tercihi';
import { Bosluk, Kose } from '@/constants/olcu';

/** Ayarlar (Sevdiğim Tasarım 55): lavanta bölüm başlıkları, gruplu kartlar, tonlu ikon kutuları, gradyan toggle. */
export default function SettingsScreen() {
  const { signOut, newRecoveryCode, hasRecoveryCode, recoveryCode, profile } = useAuth();
  const { myPrivacy, setMyPrivacy } = useFollow();
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [hasCode, setHasCode] = useState<boolean | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);
  const [sesAcik, sesAyarla, sesHata] = useUygulamaSesleri();

  // Kod ekranı kapanınca (ya da açılışta) kodun olup olmadığı sunucudan okunur.
  useEffect(() => {
    if (recoveryCode) return;
    let active = true;
    hasRecoveryCode()
      .then((v) => active && setHasCode(v))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hasRecoveryCode, recoveryCode]);

  async function onNewCode() {
    if (codeBusy) return;
    const ok = await confirmAction(
      'Yeni kurtarma kodu',
      'Yeni kod oluşturulunca eski kod geçersiz olur. Devam edilsin mi?',
      'Oluştur',
    );
    if (!ok) return;
    setError('');
    setInfo('');
    setCodeBusy(true);
    try {
      await newRecoveryCode(); // Kod ekranı kendiliğinden açılır.
    } catch (e) {
      setError(errorToMessage(e, 'Kurtarma kodu oluşturulamadı.'));
    } finally {
      setCodeBusy(false);
    }
  }

  async function onPrivacy(p: ProfilePrivacy) {
    if (p === myPrivacy) return;
    setError('');
    setInfo('');
    try {
      await setMyPrivacy(p);
      setInfo(`Profil gizliliği: ${PRIVACY_LABELS[p]}.`);
    } catch (e) {
      setError(errorToMessage(e, 'Ayar kaydedilemedi.'));
    }
  }

  return (
    <Screen header={<AppHeader />}>
      <SayfaBasligi baslik="Ayarlar" />

      <Etiket>Bildirimler ve ses</Etiket>
      <View style={styles.card}>
        <Row
          icon="ses"
          ton="nane"
          label="Uygulama sesleri"
          sub={sesAcik ? 'Açık' : 'Kapalı'}
          subTon={sesAcik ? 'nane' : undefined}
          sag={
            <GradyanToggle
              testID="ayar-uygulama-sesleri"
              deger={sesAcik}
              onDegis={(v) => {
                sesAyarla(v);
                if (v) sesCal('ayar_anahtari');
              }}
              etiket="Uygulama sesleri"
            />
          }
        />
        {sesHata ? <Text style={[styles.rowSub, styles.hata]}>Ayar kaydedilemedi. Tekrar dene.</Text> : null}
      </View>

      <Etiket>Gizlilik</Etiket>
      <View style={styles.card}>
        <Row icon="kilit" ton="pembe" label="Profil gizliliği" sub={PRIVACY_LABELS[myPrivacy]} subTon="pembe" />
        <View accessibilityRole="radiogroup">
          {PRIVACY_LEVELS.map((p) => {
            const on = myPrivacy === p;
            return (
              <Pressable
                key={p}
                testID={`gizlilik-${p}`}
                onPress={() => void onPrivacy(p)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={({ pressed }) => [styles.secenek, on && styles.secenekOn, pressed && { opacity: 0.8 }]}>
                <Text style={[styles.secenekYazi, on && { color: Brand.text }]} numberOfLines={1}>
                  {PRIVACY_LABELS[p]}
                </Text>
                <View style={[styles.radyo, on && styles.radyoOn]}>{on ? <SevdigimIkon ad="tik" renk={Brand.koyuYazi} boyut={14} kalinlik={3} /> : null}</View>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.ipucu} testID="gizlilik-aciklama">
          {PRIVACY_HINTS[myPrivacy]}
        </Text>
      </View>

      <Etiket>Hesap</Etiket>
      <View style={styles.card}>
        <Row
          testID="ayar-profil-duzenle"
          icon="kisi"
          ton="lavanta"
          label="Profili düzenle"
          sub={profile?.username ? `@${profile.username} · Ad, fotoğraf` : 'Ad, kullanıcı adı, fotoğraf'}
          subTon="lavanta"
          onPress={() => router.navigate({ pathname: '/profil', params: { duzenle: '1' } })}
        />
        <View style={styles.cizgi} />
        <Row
          testID="ayar-kurtarma-kodu"
          icon="anahtar"
          ton="seftali"
          label="Yeni kurtarma kodu"
          sub={hasCode === false ? 'Kurtarma kodun yok, şimdi oluştur.' : 'Eski kod geçersiz olur'}
          subTon="seftali"
          onPress={onNewCode}
        />
      </View>

      <View style={{ marginTop: Bosluk.b8 }}>
        <ErrorText>{error}</ErrorText>
        <InfoText>{info}</InfoText>
      </View>

      <Pressable
        testID="profil-cikis"
        onPress={signOut}
        accessibilityRole="button"
        style={({ pressed }) => [styles.cikis, pressed && { backgroundColor: Brand.surfaceRaised }]}>
        <SevdigimIkon ad="cikis" renk={Brand.pembe} boyut={22} />
        <Text style={styles.cikisYazi}>Çıkış yap</Text>
      </Pressable>
      <SiteYazisi />
    </Screen>
  );
}

function Etiket({ children }: { children: string }) {
  return (
    <Text style={styles.label} accessibilityRole="header">
      {children}
    </Text>
  );
}

function Row({
  icon,
  ton,
  label,
  sub,
  subTon,
  sag,
  onPress,
  testID,
}: {
  icon: SevdigimIkonAdi;
  ton: PastelTon;
  label: string;
  sub: string;
  subTon?: PastelTon;
  sag?: ReactNode;
  onPress?: () => void;
  testID?: string;
}) {
  const ic = (
    <>
      <TonluIkonKutu ad={icon} ton={ton} boyut={44} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.rowText} numberOfLines={1}>
          {label}
        </Text>
        <Text style={[styles.rowSub, { color: subTon ? PASTEL_TON[subTon].renk : Brand.textMuted }]} numberOfLines={2}>
          {sub}
        </Text>
      </View>
      {sag ?? (onPress ? <SagOk /> : null)}
    </>
  );
  if (!onPress)
    return (
      <View testID={testID} style={styles.row}>
        {ic}
      </View>
    );
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      {ic}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.lavanta, marginTop: Bosluk.b12, marginBottom: Bosluk.b10, marginLeft: Bosluk.b4 },
  card: { backgroundColor: Brand.surface, borderRadius: Kose.k24, borderWidth: 1, borderColor: Brand.line, paddingHorizontal: Bosluk.b16, paddingVertical: Bosluk.b4 },
  cizgi: { height: 1, backgroundColor: Brand.line, marginLeft: 58 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, minHeight: 76 },
  rowText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum, color: Brand.text },
  rowSub: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, marginTop: Bosluk.b2 },
  hata: { color: Brand.danger, paddingBottom: Bosluk.b10 },
  secenek: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, paddingHorizontal: Bosluk.b14, borderRadius: Kose.k16, borderWidth: 1, borderColor: 'transparent', marginTop: Bosluk.b6 },
  secenekOn: { backgroundColor: Brand.lavantaZemin, borderColor: Brand.lavanta },
  secenekYazi: { flex: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart + 1, color: Brand.textMuted },
  radyo: { width: 26, height: 26, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.textMuted, alignItems: 'center', justifyContent: 'center' },
  radyoOn: { borderColor: Brand.nane, backgroundColor: Brand.nane },
  ipucu: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, paddingVertical: Bosluk.b12 },
  cikis: {
    minHeight: 60,
    marginTop: Bosluk.b16,
    borderRadius: Kose.k20,
    borderWidth: 1,
    borderColor: Brand.pembe,
    backgroundColor: Brand.dangerSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b10,
  },
  cikisYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.pembe },
});
