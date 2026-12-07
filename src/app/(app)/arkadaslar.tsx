import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppHeader, Body, H1, Screen } from '@/components/drawer/brand-ui';
import { FriendAvatar } from '@/components/kimgeliyo/friend-avatar';
import { BadgeChips, openPerson } from '@/components/kimgeliyo/person';
import { Brand, BrandFonts } from '@/constants/brand';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { useNow } from '@/hooks/use-now';
import { personStats } from '@/lib/badges';

export default function FriendsScreen() {
  const { friends, history, loading } = useKimGeliyo();
  const now = useNow(60_000);
  return (
    <Screen header={<AppHeader title="KimGeliyo" accent="?" />}>
      <H1 accent={`${friends.length} kişi`}>Arkadaşların</H1>
      <Body style={{ marginTop: 6, marginBottom: 10 }}>Puan, sözünü tutmaya göre değişir.</Body>
      {!friends.length ? <Body>{loading ? 'Yükleniyor…' : 'Henüz arkadaşın yok.'}</Body> : null}
      {friends.map((f) => {
        const s = personStats(f.id, history, now);
        return (
          <Pressable
            key={f.id}
            onPress={() => openPerson(f.id)}
            accessibilityRole="button"
            accessibilityLabel={`${f.full_name}, ${s.score} puan. Profili aç`}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: Brand.surfaceRaised }]}>
            <FriendAvatar look={f.avatar} size={48} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>
                {f.full_name}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
                @{f.username} · {f.city}
              </Text>
              <BadgeChips stats={s} />
            </View>
            <View style={styles.score}>
              <Text style={styles.scoreN} maxFontSizeMultiplier={1.2}>
                {s.score}
              </Text>
              <Text style={styles.scoreL} maxFontSizeMultiplier={1.2}>
                puan
              </Text>
            </View>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Brand.line },
  name: { fontFamily: BrandFonts.bodyMedium, fontSize: 16, color: Brand.text },
  sub: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.textMuted, marginTop: 2 },
  score: { minWidth: 56, alignItems: 'center', backgroundColor: Brand.yellowSoft, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 8 },
  scoreN: { fontFamily: BrandFonts.heading, fontSize: 20, color: Brand.yellow },
  scoreL: { fontFamily: BrandFonts.body, fontSize: 11, color: Brand.textMuted },
});
