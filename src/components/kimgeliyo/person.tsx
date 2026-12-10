import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FriendAvatar } from '@/components/kimgeliyo/friend-avatar';
import { Brand, BrandFonts } from '@/constants/brand';
import { useAuth } from '@/lib/auth';
import { BADGES, hasBadge, type PersonStats } from '@/lib/badges';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';

export type PersonInfo = { id: string; name: string; username: string; isSelf: boolean; avatar: (size: number) => ReactNode };

/** Kimliği arkadaş ya da giriş yapan kullanıcı olan kişinin adı ve resmi. */
export function usePeople() {
  const { friendById, selfId } = useKimGeliyo();
  const { profile, session } = useAuth();
  return (id: string): PersonInfo | null => {
    if (id === selfId) {
      const name = profile?.full_name || session?.username || 'Sen';
      return {
        id,
        name,
        username: profile?.username || session?.username || '',
        isSelf: true,
        avatar: (size) =>
          profile?.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={{ width: size, height: size, borderRadius: size / 2 }} />
          ) : (
            <View style={[styles.initial, { width: size, height: size, borderRadius: size / 2 }]}>
              <Text style={[styles.initialText, { fontSize: size * 0.42 }]}>{name.charAt(0).toLocaleUpperCase('tr')}</Text>
            </View>
          ),
      };
    }
    const f = friendById(id);
    if (!f) return null;
    return { id, name: f.full_name, username: f.username, isSelf: false, avatar: (size) => <FriendAvatar look={f.avatar} size={size} /> };
  };
}

export const openPerson = (id: string) => router.push({ pathname: '/kisi/[id]', params: { id } });

/** Rozet listesi: alınanlar sarı, alınmayanlar soluk; isteğe bağlı koşul açıklamasıyla. */
export function BadgeList({ stats, showConditions }: { stats: PersonStats; showConditions?: boolean }) {
  return (
    <View style={{ gap: 10 }}>
      {BADGES.map((b) => {
        const on = hasBadge(b, stats);
        return (
          <View key={b.key} style={[styles.badge, on && styles.badgeOn]} accessibilityLabel={`${b.name}: ${on ? 'alındı' : 'henüz alınmadı'}. ${b.condition}`}>
            <View style={[styles.dot, on && styles.dotOn]}>
              <Text style={[styles.dotText, on && { color: Brand.black }]}>{on ? '✓' : '·'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.badgeName, !on && { color: Brand.textMuted }]}>{b.name.toLocaleUpperCase('tr')}</Text>
              {showConditions ? <Text style={styles.cond}>{b.condition}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Kısa rozet etiketleri (yalnızca alınanlar). */
export function BadgeChips({ stats }: { stats: PersonStats }) {
  const earned = BADGES.filter((b) => hasBadge(b, stats));
  if (!earned.length) return null;
  return (
    <View style={styles.chips}>
      {earned.map((b) => (
        <Text key={b.key} style={styles.chip} maxFontSizeMultiplier={1.2}>
          {b.name}
        </Text>
      ))}
    </View>
  );
}

/** Sıralama satırı: sıra, resim, ad, sayı. Dokununca profil açılır. */
export function RankRow({ rank, person, count, unit }: { rank: number; person: PersonInfo; count: number; unit: string }) {
  return (
    <Pressable
      onPress={() => openPerson(person.id)}
      accessibilityRole="button"
      accessibilityLabel={`${rank}. ${person.name}, ${count} ${unit}. Profili aç`}
      style={({ pressed }) => [styles.rank, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <Text style={[styles.rankN, rank === 1 && { color: Brand.yellow }]}>{rank}</Text>
      {person.avatar(40)}
      <Text style={styles.rankName} numberOfLines={1}>
        {person.isSelf ? `${person.name} (sen)` : person.name}
      </Text>
      <Text style={styles.rankCount}>
        {count} <Text style={styles.rankUnit}>{unit}</Text>
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  initial: { backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  initialText: { fontFamily: BrandFonts.bodySemiBold, color: Brand.black },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface },
  badgeOn: { borderColor: Brand.yellow, backgroundColor: Brand.yellowSoft },
  dot: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: Brand.line, alignItems: 'center', justifyContent: 'center' },
  dotOn: { backgroundColor: Brand.yellow, borderColor: Brand.yellow },
  dotText: { fontFamily: BrandFonts.bodySemiBold, fontSize: 16, color: Brand.textMuted },
  badgeName: { fontFamily: BrandFonts.heading, fontSize: 19, letterSpacing: 0.4, color: Brand.text },
  cond: { fontFamily: BrandFonts.body, fontSize: 13, lineHeight: 19, color: Brand.textMuted, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  chip: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11,
    color: Brand.black,
    backgroundColor: Brand.yellow,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  rank: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderBottomWidth: 1, borderBottomColor: Brand.line },
  rankN: { width: 22, fontFamily: BrandFonts.heading, fontSize: 20, color: Brand.textMuted, textAlign: 'center' },
  rankName: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: 16, color: Brand.text },
  rankCount: { fontFamily: BrandFonts.heading, fontSize: 20, color: Brand.yellow },
  rankUnit: { fontFamily: BrandFonts.body, fontSize: 12, color: Brand.textMuted },
});
