import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorText, InfoText } from '@/components/auth-ui';
import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { ProfilIkon, type ProfilIkonAdi } from '@/components/profil/profil-ikon';
import { SesAyari } from '@/components/ses-ayari';
import { confirmAction } from '@/components/takip/onay';
import { PrivacyPicker } from '@/components/takip/takip-ui';
import { SayfaBasligi } from '@/components/kimgeliyo/sayfa-ui';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { PRIVACY_LABELS, type ProfilePrivacy } from '@/lib/follow-service';
import { Bosluk, Kose } from '@/constants/olcu';

/** Ayarlar: hesap, gizlilik (3 seviye), ses, oturum. Profil ekranındaki ⚙ ile açılır. */
export default function SettingsScreen() {
  const { signOut, newRecoveryCode, hasRecoveryCode, recoveryCode } = useAuth();
  const { myPrivacy, setMyPrivacy } = useFollow();
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [hasCode, setHasCode] = useState<boolean | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);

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
      <SayfaBasligi>Ayarlar</SayfaBasligi>
      <Text style={styles.alt}>Hesabını, gizliliğini ve seslerini yönet.</Text>
      <Section title="Hesap">
        <Row
          testID="ayar-profil-duzenle"
          icon="kisi"
          label="Profili düzenle"
          onPress={() => router.navigate({ pathname: '/profil', params: { duzenle: '1' } })}
        />
      </Section>

      <Section title="Kurtarma kodu">
        {hasCode === false ? <Text style={styles.not}>Kurtarma kodun yok, şimdi oluştur.</Text> : null}
        <Row testID="ayar-kurtarma-kodu" icon="kilit" label="Yeni kurtarma kodu oluştur" onPress={onNewCode} />
      </Section>

      <Section title="Gizlilik">
        <View style={{ paddingVertical: Bosluk.b12 }}>
          <PrivacyPicker value={myPrivacy} onChange={onPrivacy} bare />
        </View>
      </Section>

      <Section title="Ses ve bildirim">
        <View style={styles.sesSatir}>
          <View style={styles.ic}>
            <ProfilIkon ad="ses" size={18} />
          </View>
          <View style={{ flex: 1 }}>
            <SesAyari />
          </View>
        </View>
      </Section>

      <Section title="Oturum">
        <Row testID="profil-cikis" icon="cikis" label="Çıkış yap" danger onPress={signOut} />
      </Section>

      <View style={{ marginTop: Bosluk.b12 }}>
        <ErrorText>{error}</ErrorText>
        <InfoText>{info}</InfoText>
      </View>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: Bosluk.b18 }}>
      <Text style={styles.label} accessibilityRole="header">
        {title.toLocaleUpperCase('tr')}
      </Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function Row({
  icon,
  label,
  onPress,
  danger,
  testID,
}: {
  icon: ProfilIkonAdi;
  label: string;
  onPress: () => void;
  danger?: boolean;
  testID?: string;
}) {
  const color = danger ? Brand.danger : Brand.yellow;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <View style={[styles.ic, danger && styles.icDanger]}>
        <ProfilIkon ad={icon} size={18} color={color} />
      </View>
      <Text style={[styles.rowText, danger && { color: Brand.danger }]}>{label}</Text>
      <Text style={styles.chev}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: Yazi.kucuk,
    letterSpacing: 0.9,
    color: Brand.textFaint,
    marginBottom: Bosluk.b8,
    marginLeft: Bosluk.b4,
  },
  card: { backgroundColor: Brand.surface, borderWidth: 1.5, borderColor: Brand.line, borderRadius: Kose.k16, paddingHorizontal: Bosluk.b14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: TOUCH_MIN + 8 },
  sesSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, paddingVertical: Bosluk.b12 },
  ic: { width: 32, height: 32, borderRadius: Kose.k8, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  icDanger: { backgroundColor: Brand.dangerSoft },
  rowText: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.vurgu, color: Brand.text },
  not: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.warning, paddingTop: Bosluk.b12 },
  chev: { fontFamily: BrandFonts.body, fontSize: Yazi.altBaslik, color: Brand.textFaint },
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.vurgu, color: Brand.textMuted, marginTop: Bosluk.b4 },
});
