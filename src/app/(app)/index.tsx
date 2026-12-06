import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, brandStyles, H1, H2, IconButton, Label, PrimaryButton, Screen } from '@/components/drawer/brand-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { useAuth } from '@/lib/auth';

// Örnek veri: üyelik ve organizasyon altyapısı bağlanınca gerçek veriyle değişecek.
const NEXT = { title: 'Cumartesi akşam yemeği', place: "Ayşe'lerde", when: new Date(Date.now() + (6 * 24 + 21) * 3600e3 + 34 * 60e3) };
const INVITES = [
  { title: 'Pazar kahvaltısı', sub: 'Mert · 8 kişi davetli', status: '5 geliyor', ok: true, icon: require('@/assets/images/menu-icons/door.png') },
  { title: 'Doğum günü sürprizi', sub: 'Zeynep · 21 Aralık', status: 'Yanıt bekliyor', ok: false, icon: require('@/assets/images/menu-icons/cal.png') },
];

function useCountdown(target: Date) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const ms = Math.max(0, target.getTime() - now);
  const d = Math.floor(ms / 86400e3);
  const h = Math.floor((ms % 86400e3) / 3600e3);
  const m = Math.floor((ms % 3600e3) / 60e3);
  return [d, h, m].map((n) => String(n).padStart(2, '0'));
}

function formatWhen(d: Date) {
  return d.toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

export default function HomeScreen() {
  const [d, h, m] = useCountdown(NEXT.when);
  const { profile } = useAuth();
  const firstName = (profile?.full_name || profile?.username || '').split(' ')[0];
  return (
    <Screen
      header={
        <AppHeader
          title="KimGeliyo"
          accent="?"
          right={<IconButton icon={require('@/assets/images/menu-icons/bell.png')} label="Bildirimler" />}
        />
      }
      footer={<PrimaryButton label="Organizasyon oluştur" icon={require('@/assets/images/menu-icons/plus.png')} />}>
      <H1 accent="kim geliyor bakalım.">{firstName ? `Merhaba ${firstName},` : 'Merhaba,'}</H1>

      <View style={[brandStyles.card, { marginTop: 20 }]}>
        <Label>Yaklaşan buluşma</Label>
        <Text style={styles.cardTitle}>{NEXT.title}</Text>
        <Body style={{ fontSize: 14, lineHeight: 20 }}>
          {NEXT.place} · {formatWhen(NEXT.when)}
        </Body>
        <View style={styles.cd} accessibilityLabel={`${d} gün ${h} saat ${m} dakika kaldı`}>
          {[
            [d, 'gün'],
            [h, 'saat'],
            [m, 'dakika'],
          ].map(([v, u]) => (
            <View key={u} style={styles.cdBox}>
              <Text style={styles.cdNum}>{v}</Text>
              <Text style={styles.cdUnit}>{u}</Text>
            </View>
          ))}
        </View>
      </View>

      <H2>Davetlerin</H2>
      {INVITES.map((it) => (
        <View key={it.title} style={styles.row}>
          <View style={styles.rowIcon}>
            <Image source={it.icon} style={{ width: 22, height: 22 }} tintColor={Brand.yellow} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{it.title}</Text>
            <Text style={styles.rowSub}>{it.sub}</Text>
          </View>
          <Text style={[styles.pill, it.ok ? styles.pillOk : styles.pillWait]}>{it.status}</Text>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: 19, color: Brand.text, marginTop: 8, marginBottom: 2 },
  cd: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cdBox: { flex: 1, backgroundColor: Brand.black, borderRadius: 14, paddingVertical: 10, alignItems: 'center' },
  cdNum: { fontFamily: BrandFonts.heading, fontSize: 30, color: Brand.yellow },
  cdUnit: { fontFamily: BrandFonts.body, fontSize: 12, color: Brand.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, borderBottomWidth: 1, borderBottomColor: Brand.line },
  rowIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: BrandFonts.bodyMedium, fontSize: 16, color: Brand.text },
  rowSub: { fontFamily: BrandFonts.body, fontSize: 14, color: Brand.textMuted, marginTop: 2 },
  pill: { fontFamily: BrandFonts.bodySemiBold, fontSize: 13, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, overflow: 'hidden' },
  pillOk: { backgroundColor: Brand.yellowSoft, color: Brand.yellow },
  pillWait: { backgroundColor: '#2A2A2A', color: Brand.textMuted },
});
