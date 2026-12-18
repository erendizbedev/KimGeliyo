import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { ErrorText, InfoText } from '@/components/auth-ui';
import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { ProfilIkon, type ProfilIkonAdi } from '@/components/profil/profil-ikon';
import { confirmAction } from '@/components/takip/onay';
import { Icon } from '@/components/kimgeliyo/icon';
import { SayfaBasligi, SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { PRIVACY_HINTS, PRIVACY_LABELS, PRIVACY_LEVELS, type ProfilePrivacy } from '@/lib/follow-service';
import { sesCal } from '@/lib/ses';
import { useUygulamaSesleri } from '@/lib/use-ses-tercihi';
import { Bosluk, Kose } from '@/constants/olcu';

/** Ayarlar: hesap, gizlilik (3 seviye), ses, oturum. Profil ekranındaki ⚙ ile açılır. */
export default function SettingsScreen() {
  const { signOut, newRecoveryCode, hasRecoveryCode, recoveryCode } = useAuth();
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
    <Screen sigdir
      header={<AppHeader />}
      footer={
        <>
          <Pressable
            testID="profil-cikis"
            onPress={signOut}
            accessibilityRole="button"
            style={({ pressed }) => [styles.cikis, pressed && { backgroundColor: Brand.surfaceRaised }]}>
            <ProfilIkon ad="cikis" size={18} color={Brand.danger} />
            <Text style={styles.cikisYazi}>Çıkış yap</Text>
          </Pressable>
          <SiteYazisi />
        </>
      }>
      <SayfaBasligi>Ayarlar</SayfaBasligi>
      <Text style={styles.alt}>Hesabını, gizliliğini ve seslerini yönet.</Text>

      <Etiket>Hesap</Etiket>
      <View style={styles.card}>
        <Row
          testID="ayar-profil-duzenle"
          icon="kisi"
          label="Profili düzenle"
          sub="Ad, kullanıcı adı, fotoğraf"
          onPress={() => router.navigate({ pathname: '/profil', params: { duzenle: '1' } })}
        />
        <View style={styles.cizgi} />
        <Row
          testID="ayar-kurtarma-kodu"
          icon="kilit"
          label="Yeni kurtarma kodu oluştur"
          sub={hasCode === false ? 'Kurtarma kodun yok, şimdi oluştur.' : 'Eski kod geçersiz olur'}
          uyari={hasCode === false}
          onPress={onNewCode}
        />
      </View>

      <Etiket>Gizlilik</Etiket>
      <View style={styles.segment} accessibilityRole="radiogroup">
        {PRIVACY_LEVELS.map((p) => {
          const on = myPrivacy === p;
          return (
            <Pressable
              key={p}
              testID={`gizlilik-${p}`}
              onPress={() => void onPrivacy(p)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.segBtn, on && styles.segOn]}>
              <Text style={[styles.segText, on && styles.segTextOn]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {PRIVACY_LABELS[p]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.ipucu}>
        <ProfilIkon ad="goz" size={16} color={Brand.textMuted} />
        <Text style={styles.ipucuYazi} testID="gizlilik-aciklama">
          {PRIVACY_HINTS[myPrivacy]}
        </Text>
      </View>

      <Etiket>Ses</Etiket>
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.ic}>
            <ProfilIkon ad="ses" size={20} color={Brand.text} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowText}>Uygulama sesleri</Text>
            <Text style={styles.rowSub}>Dokunuşta küçük sesler</Text>
            {sesHata ? <Text style={[styles.rowSub, { color: Brand.danger }]}>Ayar kaydedilemedi. Tekrar dene.</Text> : null}
          </View>
          <Switch
            testID="ayar-uygulama-sesleri"
            value={sesAcik}
            onValueChange={(v) => {
              sesAyarla(v);
              if (v) sesCal('ayar_anahtari');
            }}
            trackColor={{ false: Brand.line, true: Brand.yellow }}
            thumbColor={Brand.black}
            {...{ activeThumbColor: Brand.black }}
            accessibilityLabel="Uygulama sesleri"
          />
        </View>
      </View>

      <View style={{ marginTop: Bosluk.b8 }}>
        <ErrorText>{error}</ErrorText>
        <InfoText>{info}</InfoText>
      </View>
    </Screen>
  );
}

function Etiket({ children }: { children: string }) {
  return (
    <Text style={styles.label} accessibilityRole="header">
      {children.toLocaleUpperCase('tr')}
    </Text>
  );
}

function Row({
  icon,
  label,
  sub,
  uyari,
  onPress,
  testID,
}: {
  icon: ProfilIkonAdi;
  label: string;
  sub: string;
  uyari?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <View style={styles.ic}>
        <ProfilIkon ad={icon} size={20} color={Brand.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowText} numberOfLines={1}>
          {label}
        </Text>
        <Text style={[styles.rowSub, uyari && { color: Brand.warning }]} numberOfLines={2}>
          {sub}
        </Text>
      </View>
      <Icon name="chevron-right" size={18} color={Brand.textFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, color: Brand.textMuted, marginTop: Bosluk.b4 },
  label: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1, color: Brand.textFaint, marginTop: Bosluk.b20, marginBottom: Bosluk.b8 },
  card: { backgroundColor: Brand.surface, borderRadius: Kose.k20, paddingHorizontal: Bosluk.b16 },
  cizgi: { height: 1, backgroundColor: Brand.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 64 },
  ic: { width: 40, height: 40, borderRadius: Kose.k12, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  rowText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, color: Brand.text },
  rowSub: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, color: Brand.textMuted, marginTop: Bosluk.b2 },
  segment: { flexDirection: 'row', backgroundColor: Brand.surface, borderRadius: Kose.k12, padding: Bosluk.b4, minHeight: TOUCH_MIN },
  segBtn: { flex: 1, minHeight: 40, borderRadius: Kose.k8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Bosluk.b4 },
  segOn: { backgroundColor: Brand.surfaceRaised },
  segText: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk + 1, color: Brand.textMuted },
  segTextOn: { fontFamily: BrandFonts.bodySemiBold, color: Brand.text },
  ipucu: { flexDirection: 'row', gap: Bosluk.b8, marginTop: Bosluk.b8, alignItems: 'flex-start' },
  ipucuYazi: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, lineHeight: 18, color: Brand.textMuted },
  cikis: { minHeight: TOUCH_MIN, borderRadius: Kose.k16, borderWidth: 1.5, borderColor: Brand.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b10 },
  cikisYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, color: Brand.danger },
});
