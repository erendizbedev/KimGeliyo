import { router, useLocalSearchParams } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  AppHeader,
  Body,
  H2,
  Label,
  Screen,
} from "@/components/drawer/brand-ui";
import { BadgeList, usePeople } from "@/components/kimgeliyo/person";
import {
  FollowButton,
  FollowStats,
  PrivateNotice,
} from "@/components/takip/takip-ui";
import { Brand, BrandFonts } from "@/constants/brand";
import { useNow } from "@/hooks/use-now";
import {
  HISTORY_LABELS,
  personHistory,
  type HistoryStatus,
} from "@/lib/activity";
import { personStats } from "@/lib/badges";
import { formatEventDate } from "@/lib/date-utils";
import { findReason } from "@/lib/event-reasons";
import { useFollow } from "@/lib/follow-context";
import { useKimGeliyo } from "@/lib/kimgeliyo-context";

const STATUS_COLOR: Record<HistoryStatus, string> = {
  organized: Brand.yellow,
  came: Brand.yellow,
  noShow: Brand.danger,
  excused: Brand.textMuted,
  declined: Brand.danger,
  going: Brand.text,
  pending: Brand.textMuted,
  unmarked: Brand.textMuted,
};

/** Kişi profili: Takip et; gizli profilde yalnızca ad + fotoğraf; açık profilde sosyal puan, rozetler, düzenlediği ve katıldığı / katılmadığı organizasyonlar. */
export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { history, events, loading, friendById } = useKimGeliyo();
  const { person: followView, toggleFollow } = useFollow();
  const people = usePeople();
  const person = people(String(id ?? ""));
  const now = useNow(60_000);

  if (!person) {
    return (
      <Screen header={<AppHeader title="Profil" />}>
        <Body>{loading ? "Yükleniyor…" : "Kişi bulunamadı."}</Body>
      </Screen>
    );
  }

  const friend = friendById(person.id);
  const p = person.isSelf ? null : followView(person.id);
  const canSee = !p || p.canSeeDetails;
  const stats = personStats(person.id, history, now);
  const items = personHistory(person.id, history, now);
  const ownIds = new Set(events.map((e) => e.id));

  return (
    <Screen header={<AppHeader title="Profil" />}>
      <View style={styles.head}>
        {person.avatar(84)}
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={2} testID="kisi-ad">
            {person.name.toLocaleUpperCase("tr")}
          </Text>
          {canSee && person.username ? (
            <Text style={styles.user}>
              @{person.username}
              {friend?.city ? ` · ${friend.city}` : ""}
            </Text>
          ) : null}
        </View>
        {canSee ? (
          <View
            style={styles.score}
            accessibilityLabel={`Sosyal puan ${stats.score}`}
          >
            <Text
              testID="profil-puan"
              style={styles.scoreN}
              maxFontSizeMultiplier={1.2}
            >
              {stats.score}
            </Text>
            <Text style={styles.scoreL}>puan</Text>
          </View>
        ) : null}
      </View>
      {p && canSee && p.bio ? (
        <Text style={styles.bio} testID="kisi-bio">
          {p.bio}
        </Text>
      ) : null}
      {p ? (
        <View style={styles.follow}>
          {p.followsMe && canSee ? (
            <Text style={styles.tag}>Seni takip ediyor</Text>
          ) : null}
          {canSee ? <FollowStats counts={p.counts} /> : null}
          <FollowButton
            following={p.iFollow}
            onPress={() => toggleFollow(person.id)}
          />
        </View>
      ) : null}

      {!canSee ? (
        <PrivateNotice />
      ) : (
        <>
          <View style={styles.stats}>
            <Stat n={stats.organized} label="Düzenledi" />
            <Stat n={stats.kept} label="Katıldı" />
            <Stat n={stats.broke} label="Gelmedi" />
            <Stat
              n={stats.declinedWithExcuse + stats.declinedNoExcuse}
              label="Katılmadı"
            />
          </View>

          <H2>Rozetler</H2>
          <BadgeList stats={stats} />

          <H2>Organizasyonlar</H2>
          {!items.length ? <Body>Henüz organizasyon yok.</Body> : null}
          {items.map(({ event: e, status, excuse }) => {
            const reason = findReason(e.reason);
            const by = status === "organized" ? null : people(e.ownerId)?.name;
            const open = ownIds.has(e.id)
              ? () =>
                  router.push({
                    pathname: "/etkinlik/[id]",
                    params: { id: e.id },
                  })
              : undefined;
            return (
              <Pressable
                key={e.id}
                onPress={open}
                disabled={!open}
                accessibilityLabel={`${e.title}, ${formatEventDate(e.startsAt)}, ${HISTORY_LABELS[status]}`}
                style={({ pressed }) => [
                  styles.item,
                  pressed && { backgroundColor: Brand.surfaceRaised },
                ]}
              >
                <Text style={styles.emoji}>{reason?.emoji ?? "✨"}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title} numberOfLines={1}>
                    {e.title}
                  </Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {formatEventDate(e.startsAt)}
                  </Text>
                  {by ? (
                    <Text style={styles.sub} numberOfLines={1}>
                      Düzenleyen: {by}
                    </Text>
                  ) : null}
                  {excuse && status === "excused" ? (
                    <Text style={styles.sub} numberOfLines={1}>
                      Mazeret: {excuse}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.status, { color: STATUS_COLOR[status] }]}>
                  {HISTORY_LABELS[status]}
                </Text>
              </Pressable>
            );
          })}
          <View style={{ marginTop: 14 }}>
            <Label>Puan, sözünü tutmaya göre değişir</Label>
          </View>
        </>
      )}
    </Screen>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN} maxFontSizeMultiplier={1.2}>
        {n}
      </Text>
      <Text style={styles.statL} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 12 },
  name: {
    fontFamily: BrandFonts.heading,
    fontSize: 26,
    lineHeight: 32,
    color: Brand.text,
  },
  user: {
    fontFamily: BrandFonts.body,
    fontSize: 14,
    color: Brand.textMuted,
    marginTop: 2,
  },
  score: {
    minWidth: 72,
    alignItems: "center",
    backgroundColor: Brand.yellowSoft,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  scoreN: { fontFamily: BrandFonts.heading, fontSize: 30, color: Brand.yellow },
  scoreL: { fontFamily: BrandFonts.body, fontSize: 12, color: Brand.textMuted },
  bio: {
    fontFamily: BrandFonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: Brand.text,
    marginTop: 12,
  },
  follow: { alignItems: "flex-start", gap: 8, marginTop: 12 },
  tag: {
    fontFamily: BrandFonts.body,
    fontSize: 12,
    color: Brand.textMuted,
    backgroundColor: Brand.surfaceRaised,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  stats: { flexDirection: "row", gap: 8, marginTop: 18 },
  stat: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: Brand.surface,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  statN: { fontFamily: BrandFonts.heading, fontSize: 22, color: Brand.text },
  statL: { fontFamily: BrandFonts.body, fontSize: 12, color: Brand.textMuted },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
  },
  emoji: { fontSize: 24, width: 32, textAlign: "center" },
  title: { fontFamily: BrandFonts.bodyMedium, fontSize: 16, color: Brand.text },
  sub: {
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.textMuted,
    marginTop: 2,
  },
  status: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    maxWidth: 120,
    textAlign: "right",
  },
});
