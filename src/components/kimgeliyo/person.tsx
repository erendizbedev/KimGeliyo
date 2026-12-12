import type { ReactNode } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BadgeIcon } from '@/components/kimgeliyo/badge-icon';
import { UyeAvatar } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { BADGES, type BadgeRule } from '@/lib/badges';
import { useFollow } from '@/lib/follow-context';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import type { PersonSummary } from '@/lib/people-service';

export type PersonInfo = { id: string; name: string; username: string; isSelf: boolean; avatar: (size: number) => ReactNode };

/**
 * Kimliği bilinen kişinin adı ve resmi: giriş yapan kullanıcı, etkinliklerdeki kişiler
 * (sahip, davetliler, yorum yazanlar) ya da takip listelerinden/aramadan bilinen üyeler.
 * Hepsi sunucudan gelir; bilinmeyen kimlik için null.
 */
export function usePeople() {
  const { events, selfId } = useKimGeliyo();
  const { serverPerson } = useFollow();
  const { profile, session } = useAuth();
  return (id: string): PersonInfo | null => {
    if (id === selfId) {
      const name = profile?.full_name || session?.username || 'Sen';
      return {
        id,
        name,
        username: profile?.username || session?.username || '',
        isSelf: true,
        avatar: (size) => <UyeAvatar person={{ full_name: name, avatar_url: profile?.avatar_url ?? null }} size={size} />,
      };
    }
    let p: PersonSummary | undefined = serverPerson(id);
    if (!p) {
      for (const e of events) {
        p = e.owner.id === id ? e.owner : (e.invitees.find((i) => i.id === id) ?? e.comments.find((c) => c.authorId === id)?.author ?? undefined);
        if (p) break;
      }
    }
    if (!p) return null;
    const person = p;
    return {
      id,
      name: person.full_name,
      username: person.username ?? '',
      isSelf: false,
      avatar: (size) => <UyeAvatar person={person} size={size} />,
    };
  };
}

export const openPerson = (id: string) => router.push({ pathname: '/kisi/[id]', params: { id } });

/**
 * Rozet listesi: alınanlar sarı, alınmayanlar soluk; isteğe bağlı koşul açıklamasıyla.
 * Hangi rozetin alındığını sunucu söyler (earned).
 */
export function BadgeList({ earned, showConditions }: { earned: readonly BadgeRule[]; showConditions?: boolean }) {
  const keys = new Set(earned.map((b) => b.key));
  // Katalogda olmayan (sunucuya sonradan eklenen) rozetler de gösterilir.
  const all = [...BADGES, ...earned.filter((b) => !BADGES.some((x) => x.key === b.key))];
  return (
    <View style={{ gap: 10 }}>
      {all.map((b) => {
        const on = keys.has(b.key);
        return (
          <View key={b.key} style={[styles.badge, on && styles.badgeOn]} accessibilityLabel={`${b.name}: ${on ? 'alındı' : 'henüz alınmadı'}. ${b.condition}`}>
            <BadgeIcon badgeKey={b.key} earned={on} size={56} />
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

/** Kısa rozet etiketleri (yalnızca alınanlar, sunucudan). */
export function BadgeChips({ earned }: { earned: readonly BadgeRule[] }) {
  if (!earned.length) return null;
  return (
    <View style={styles.chips}>
      {earned.map((b) => (
        <View key={b.key} style={styles.chip}>
          <BadgeIcon badgeKey={b.key} earned size={16} />
          <Text style={styles.chipText} maxFontSizeMultiplier={1.2}>
            {b.name}
          </Text>
        </View>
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
  badge: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 8, paddingRight: 14, borderRadius: 16, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface },
  badgeOn: { borderColor: Brand.yellow, backgroundColor: Brand.yellowSoft },
  badgeName: { fontFamily: BrandFonts.heading, fontSize: Yazi.bolum, color: Brand.text },
  cond: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 19, color: Brand.textMuted, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: Brand.yellow,
    backgroundColor: Brand.yellowSoft,
    borderRadius: 8,
    paddingLeft: 3,
    paddingRight: 7,
    paddingVertical: 2,
  },
  chipText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.yellow },
  rank: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderBottomWidth: 1, borderBottomColor: Brand.line },
  rankN: { width: 22, fontFamily: BrandFonts.headingBold, fontSize: Yazi.bolum, color: Brand.textMuted, textAlign: 'center' },
  rankName: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.text },
  rankCount: { fontFamily: BrandFonts.headingBold, fontSize: Yazi.bolum, color: Brand.yellow },
  rankUnit: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
});
