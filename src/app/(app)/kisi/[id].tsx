import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { ZodiacBadge } from '@/components/burc/zodiac-badge';
import { AppHeader, Body, brandStyles, H2, Screen } from '@/components/drawer/brand-ui';
import { FriendAvatar } from '@/components/kimgeliyo/friend-avatar';
import { FollowButton, FollowStats, PrivateNotice } from '@/components/takip/takip-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { useNow } from '@/hooks/use-now';
import { formatEventDate } from '@/lib/date-utils';
import { useFollow } from '@/lib/follow-context';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import type { Rsvp } from '@/lib/kimgeliyo-service';
import { socialScore } from '@/lib/social-score';

const RSVP_TEXT: Record<Rsvp, string> = { going: 'Katılıyor', notGoing: 'Katılmıyor', pending: 'Yanıt bekleniyor' };

/** Başka bir kişinin profili: Takip et butonu; gizli profilde yalnızca ad + fotoğraf. */
export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { friendById, events, loading } = useKimGeliyo();
  const { person, toggleFollow } = useFollow();
  const now = useNow();
  const f = friendById(id);

  if (!f) {
    return (
      <Screen header={<AppHeader title="Profil" />}>
        <Body>{loading ? 'Yükleniyor…' : 'Bu kişi bulunamadı.'}</Body>
      </Screen>
    );
  }

  const p = person(f.id);
  const score = socialScore(f.id, events, now);
  const history = events
    .filter((e) => e.inviteeIds.includes(f.id))
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));

  return (
    <Screen header={<AppHeader title="Profil" />}>
      <View style={styles.head}>
        <FriendAvatar look={f.avatar} size={120} />
        <Text style={styles.name} testID="kisi-ad">
          {f.full_name}
        </Text>
        {p.canSeeDetails ? (
          <Text style={styles.sub}>
            @{f.username} · {f.city}
          </Text>
        ) : null}
        {/* Burç, gizli profilde diğer ayrıntılarla birlikte gizlenir. */}
        <ZodiacBadge birthDate={p.canSeeDetails ? f.birth_date : null} testID="kisi-burc" />
        {p.canSeeDetails && p.bio ? (
          <Text style={styles.bio} testID="kisi-bio">
            {p.bio}
          </Text>
        ) : null}
        {p.followsMe && p.canSeeDetails ? <Text style={styles.tag}>Seni takip ediyor</Text> : null}
        {p.canSeeDetails ? <FollowStats counts={p.counts} /> : null}
        <View style={{ marginTop: 10 }}>
          <FollowButton following={p.iFollow} onPress={() => toggleFollow(f.id)} />
        </View>
      </View>

      {!p.canSeeDetails ? (
        <PrivateNotice />
      ) : (
        <>
          <H2>Sosyal puan</H2>
          <View style={[brandStyles.card, styles.scoreCard]} testID="kisi-puan">
            <Text style={styles.scoreN}>{score.score}</Text>
            <Text style={styles.scoreMeta}>
              Sözünü tuttu: {score.kept} · Tutmadı: {score.broke}
            </Text>
          </View>

          <H2>Etkinlik geçmişi</H2>
          {!history.length ? <Body>Birlikte etkinlik yok.</Body> : null}
          {history.map((e) => (
            <View key={e.id} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.evTitle} numberOfLines={1}>
                  {e.title}
                </Text>
                <Text style={styles.evSub}>{formatEventDate(e.startsAt)}</Text>
              </View>
              <Text style={styles.evRsvp}>{RSVP_TEXT[e.attendees[f.id]?.rsvp ?? 'pending']}</Text>
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: 6, marginTop: 8 },
  name: { fontFamily: BrandFonts.heading, fontSize: 32, color: Brand.text, letterSpacing: 0.5, marginTop: 10, textAlign: 'center' },
  sub: { fontFamily: BrandFonts.bodyMedium, fontSize: 15, color: Brand.yellow },
  bio: { fontFamily: BrandFonts.body, fontSize: 15, lineHeight: 22, color: Brand.text, textAlign: 'center', maxWidth: 320 },
  tag: { fontFamily: BrandFonts.body, fontSize: 12, color: Brand.textMuted, backgroundColor: Brand.surfaceRaised, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  scoreCard: { alignItems: 'center', gap: 4 },
  scoreN: { fontFamily: BrandFonts.heading, fontSize: 44, color: Brand.yellow },
  scoreMeta: { fontFamily: BrandFonts.body, fontSize: 14, color: Brand.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderBottomWidth: 1, borderBottomColor: Brand.line },
  evTitle: { fontFamily: BrandFonts.bodyMedium, fontSize: 16, color: Brand.text },
  evSub: { fontFamily: BrandFonts.body, fontSize: 13, color: Brand.textMuted, marginTop: 2 },
  evRsvp: { fontFamily: BrandFonts.bodySemiBold, fontSize: 13, color: Brand.yellow },
});
