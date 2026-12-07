import { StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H1, Screen } from '@/components/drawer/brand-ui';
import { FriendAvatar } from '@/components/kimgeliyo/friend-avatar';
import { Brand, BrandFonts } from '@/constants/brand';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { socialScore } from '@/lib/social-score';

export default function FriendsScreen() {
  const { friends, events, loading } = useKimGeliyo();
  return (
    <Screen header={<AppHeader title="KimGeliyo" accent="?" />}>
      <H1 accent={`${friends.length} kişi`}>Arkadaşların</H1>
      <Body style={{ marginTop: 6, marginBottom: 10 }}>Puan, sözünü tutmaya göre değişir.</Body>
      {!friends.length ? <Body>{loading ? 'Yükleniyor…' : 'Henüz arkadaşın yok.'}</Body> : null}
      {friends.map((f) => {
        const s = socialScore(f.id, events);
        return (
          <View key={f.id} style={styles.row}>
            <FriendAvatar look={f.avatar} size={48} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>
                {f.full_name}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
                @{f.username} · {f.city}
              </Text>
            </View>
            <View style={styles.score} accessibilityLabel={`Sosyal puan ${s.score}`}>
              <Text style={styles.scoreN} maxFontSizeMultiplier={1.2}>
                {s.score}
              </Text>
              <Text style={styles.scoreL} maxFontSizeMultiplier={1.2}>
                puan
              </Text>
            </View>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, borderBottomWidth: 1, borderBottomColor: Brand.line },
  name: { fontFamily: BrandFonts.bodyMedium, fontSize: 16, color: Brand.text },
  sub: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.textMuted, marginTop: 2 },
  score: { minWidth: 56, alignItems: 'center', backgroundColor: Brand.yellowSoft, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 8 },
  scoreN: { fontFamily: BrandFonts.heading, fontSize: 20, color: Brand.yellow },
  scoreL: { fontFamily: BrandFonts.body, fontSize: 11, color: Brand.textMuted },
});
