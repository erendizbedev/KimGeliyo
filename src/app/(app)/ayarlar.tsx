import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorText, InfoText } from '@/components/auth-ui';
import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { ProfilIkon, type ProfilIkonAdi } from '@/components/profil/profil-ikon';
import { SesAyari } from '@/components/ses-ayari';
import { PrivacyPicker } from '@/components/takip/takip-ui';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { PRIVACY_LABELS, type ProfilePrivacy } from '@/lib/follow-service';

/** Ayarlar: hesap, gizlilik (3 seviye), ses, oturum. Profil ekranındaki ⚙ ile açılır. */
export default function SettingsScreen() {
  const { signOut } = useAuth();
  const { myPrivacy, setMyPrivacy } = useFollow();
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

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
    <Screen header={<AppHeader title="Ayarlar" />}>
      <Section title="Hesap">
        <Row
          testID="ayar-profil-duzenle"
          icon="kisi"
          label="Profili düzenle"
          onPress={() => router.push({ pathname: '/profil', params: { duzenle: '1' } })}
        />
      </Section>

      <Section title="Gizlilik">
        <View style={{ paddingVertical: 12 }}>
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

      <View style={{ marginTop: 12 }}>
        <ErrorText>{error}</ErrorText>
        <InfoText>{info}</InfoText>
      </View>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: 18 }}>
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
    letterSpacing: 1.6,
    color: Brand.yellow,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: 20, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: TOUCH_MIN + 8 },
  sesSatir: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  ic: { width: 36, height: 36, borderRadius: 11, backgroundColor: Brand.yellowSoft, alignItems: 'center', justifyContent: 'center' },
  icDanger: { backgroundColor: 'rgba(240,144,126,0.14)' },
  rowText: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  chev: { fontFamily: BrandFonts.body, fontSize: Yazi.sayfa, color: Brand.textMuted },
});
