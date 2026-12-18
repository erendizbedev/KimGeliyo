import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ZodiacBadge } from '@/components/burc/zodiac-badge';
import { AppHeader, Body, H2, Label, Screen } from '@/components/drawer/brand-ui';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { BadgeRow } from '@/components/kimgeliyo/badge-row';
import { usePeople } from '@/components/kimgeliyo/person';
import { FollowButton, FollowStats, PrivateNotice } from '@/components/takip/takip-ui';
import { KucukButon, UyeAvatar, useFollowPress } from '@/components/takip/uye-ui';
import { ErrorText } from '@/components/auth-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { HISTORY_LABELS, personHistory, type HistoryStatus } from '@/lib/activity';
import { useAuth } from '@/lib/auth';
import { withAllBadges, type StatsView } from '@/lib/badges';
import { formatEventDate } from '@/lib/date-utils';
import { findReason } from '@/lib/event-reasons';
import { useFollow } from '@/lib/follow-context';
import { accountService } from '@/lib/kimgeliyo-backend';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { errorToMessage } from '@/lib/errors';
import { PeopleError } from '@/lib/people-service';
import { Bosluk, Kose } from '@/constants/olcu';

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

/**
 * Kişi profili (sunucudan): Takip et; gizli profilde yalnızca ad + fotoğraf; açık profilde sosyal
 * puan, rozetler (GET /users/:id/stats), düzenlediği ve katıldığı / katılmadığı organizasyonlar
 * (yalnızca senin de içinde olduğun etkinlikler görünür).
 */
export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { selfId } = useKimGeliyo();
  const pid = String(id ?? '');
  if (!pid) {
    return (
      <Screen header={<AppHeader />}>
        <Body>Kişi bulunamadı.</Body>
      </Screen>
    );
  }
  return pid === selfId ? <SelfProfile /> : <MemberProfile id={pid} />;
}

/** Kendi profilin (başkalarının gördüğü gibi). */
function SelfProfile() {
  const { profile, session } = useAuth();
  const { myStats, myStatsError, refreshStats } = useKimGeliyo();
  const { myCounts } = useFollow();
  useFocusEffect(
    useCallback(() => {
      void refreshStats();
    }, [refreshStats]),
  );
  const name = profile?.full_name || session?.username || 'Sen';
  return (
    <Screen header={<AppHeader />}>
      <View style={styles.head}>
        <UyeAvatar person={{ full_name: name, avatar_url: profile?.avatar_url ?? null }} size={84} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={2} testID="kisi-ad">
            {name}
          </Text>
          {profile?.username ? <Text style={styles.user}>@{profile.username}</Text> : null}
          <ZodiacBadge birthDate={profile?.birth_date ?? null} testID="kisi-burc" />
        </View>
        {myStats ? <ScoreBox score={myStats.stats.score} /> : null}
      </View>
      {profile?.bio ? (
        <Text style={styles.bio} testID="kisi-bio">
          {profile.bio}
        </Text>
      ) : null}
      {/* Rozetler: hakkında yazısının hemen altında (yoksa burçtan sonra) */}
      {myStats ? <BadgeRow earned={myStats.badges} testID="kisi-rozetler" /> : null}
      <View style={styles.follow}>
        <FollowStats counts={myCounts} />
      </View>
      <ProfileDetails personId={profile?.id ?? ''} view={myStats} error={myStatsError} onRetry={refreshStats} />
    </Screen>
  );
}

/** Sayılar ve ortak organizasyonlar (rozetler üstte, hakkında yazısının altında). */
function ProfileDetails({
  personId,
  view,
  error,
  onRetry,
}: {
  personId: string;
  view: StatsView | null;
  error: string | null;
  onRetry: () => Promise<unknown>;
}) {
  const { events } = useKimGeliyo();
  const people = usePeople();
  const now = useNow(60_000);
  const items = personHistory(personId, events, now);
  if (error) return <LoadError message={error} onRetry={onRetry} />;
  if (!view) return <Body style={{ marginTop: Bosluk.b18 }}>Yükleniyor…</Body>;
  const stats = view.stats;
  return (
    <>
      <View style={styles.stats}>
        <Stat n={stats.organized} label="Düzenledi" />
        <Stat n={stats.kept} label="Katıldı" />
        <Stat n={stats.broke} label="Gelmedi" />
        <Stat n={stats.declinedWithExcuse + stats.declinedNoExcuse} label="Katılmadı" />
      </View>

      <H2>Organizasyonlar</H2>
      {!items.length ? <Body>Birlikte olduğunuz bir organizasyon yok.</Body> : null}
      {items.map(({ event: e, status, excuse }) => {
        const reason = findReason(e.reason);
        const by = status === 'organized' ? null : (people(e.ownerId)?.name ?? e.owner.full_name);
        return (
          <Pressable
            key={e.id}
            onPress={() => router.push({ pathname: '/etkinlik/[id]', params: { id: e.id } })}
            accessibilityRole="button"
            accessibilityLabel={`${e.title}, ${formatEventDate(e.startsAt)}, ${HISTORY_LABELS[status]}`}
            style={({ pressed }) => [styles.item, pressed && { backgroundColor: Brand.surfaceRaised }]}>
            <Text style={styles.emoji}>{reason?.emoji ?? '✨'}</Text>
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
              {excuse && status === 'excused' ? (
                <Text style={styles.sub} numberOfLines={1}>
                  Mazeret: {excuse}
                </Text>
              ) : null}
            </View>
            <Text style={[styles.status, { color: STATUS_COLOR[status] }]}>{HISTORY_LABELS[status]}</Text>
          </Pressable>
        );
      })}
      <View style={{ marginTop: Bosluk.b14 }}>
        <Label>Puan, sözünü tutmaya göre değişir</Label>
      </View>
    </>
  );
}

function ScoreBox({ score }: { score: number }) {
  return (
    <View style={styles.score} accessibilityLabel={`Sosyal puan ${score}`}>
      <Text testID="profil-puan" style={styles.scoreN} maxFontSizeMultiplier={1.2}>
        {score}
      </Text>
      <Text style={styles.scoreL}>puan</Text>
    </View>
  );
}

type StatsState = { id: string; view: StatsView | null; error: string | null; hidden: boolean };

/** Kim Geliyo üyesinin profili: sunucudan yüklenir; gizlilik kuralını sunucu uygular. */
function MemberProfile({ id }: { id: string }) {
  const { person: followView, serverPerson, loadPerson, requests, acceptRequest, rejectRequest } = useFollow();
  const [state, setState] = useState<{ loading: boolean; error: string; notFound: boolean }>({ loading: true, error: '', notFound: false });
  const [stats, setStats] = useState<StatsState>({ id: '', view: null, error: null, hidden: false });
  const [actionError, setActionError] = useState('');
  const pressFollow = useFollowPress(setActionError);

  const loadStats = useCallback(async () => {
    try {
      const view = await accountService.getUserStats(id);
      setStats({ id, view, error: null, hidden: false });
    } catch (e) {
      // Ayrıntılar gizliyse (403 profile_hidden) puan gösterilmez.
      if ((e as { code?: string }).code === 'profile_hidden') setStats({ id, view: null, error: null, hidden: true });
      else setStats({ id, view: null, error: errorToMessage(e, 'Puan yüklenemedi.'), hidden: false });
    }
  }, [id]);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const p = await loadPerson(id);
      setState({ loading: false, error: '', notFound: false });
      if (p.can_see_details) await loadStats();
      else setStats({ id, view: null, error: null, hidden: true });
    } catch (e) {
      const notFound = e instanceof PeopleError && e.code === 'user_not_found';
      setState({ loading: false, error: errorToMessage(e, 'Profil yüklenemedi. Tekrar dene.'), notFound });
    }
  }, [id, loadPerson, loadStats]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const member = serverPerson(id);
  const p = followView(id);
  // Yükleme hatasında eski profil yerine "Tekrar dene" gösterilir.
  if (!member || !p || state.notFound || (state.error && !state.loading)) {
    return (
      <Screen header={<AppHeader />}>
        {state.loading && !state.notFound ? <Body>Yükleniyor…</Body> : null}
        {state.notFound ? <ErrorText>{state.error || 'Kişi bulunamadı.'}</ErrorText> : null}
        {!state.loading && !state.notFound ? <LoadError message={state.error} onRetry={load} testID="kisi-hata" /> : null}
      </Screen>
    );
  }

  const canSee = p.canSeeDetails;
  const pending = requests.some((r) => r.id === id);
  const raw = stats.id === id ? stats : { id, view: null, error: null, hidden: false };
  // @kimgeliyo gibi vitrin hesaplarında tüm rozetler açık.
  const view = { ...raw, view: withAllBadges(raw.view, member?.username) };

  async function answer(accept: boolean) {
    setActionError('');
    try {
      if (accept) await acceptRequest(id);
      else await rejectRequest(id);
      await load();
    } catch (e) {
      setActionError(errorToMessage(e, 'İstek yanıtlanamadı. Tekrar dene.'));
    }
  }

  return (
    <Screen header={<AppHeader />}>
      <View style={styles.head}>
        <UyeAvatar person={member} size={84} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={2} testID="kisi-ad">
            {member.full_name}
          </Text>
          {canSee && member.username ? <Text style={styles.user}>@{member.username}</Text> : null}
        </View>
        {canSee && view.view ? <ScoreBox score={view.view.stats.score} /> : null}
      </View>
      {canSee && p.bio ? (
        <Text style={styles.bio} testID="kisi-bio">
          {p.bio}
        </Text>
      ) : null}
      {/* Rozetler: hakkında yazısının hemen altında */}
      {canSee && !view.hidden && view.view ? <BadgeRow earned={view.view.badges} testID="kisi-rozetler" /> : null}
      {pending ? (
        <View style={styles.request} testID="kisi-istek">
          <Text style={styles.requestText}>{member.full_name} seni takip etmek istiyor.</Text>
          <View style={{ flexDirection: 'row', gap: Bosluk.b8 }}>
            <KucukButon primary label="Kabul et" onPress={() => answer(true)} testID="kisi-istek-kabul" />
            <KucukButon label="Reddet" onPress={() => answer(false)} testID="kisi-istek-reddet" />
          </View>
        </View>
      ) : null}
      <View style={styles.follow}>
        {p.followsMe && canSee ? <Text style={styles.tag}>Seni takip ediyor</Text> : null}
        {canSee && member.followers_count != null ? <FollowStats counts={p.counts} /> : null}
        <FollowButton status={p.status} onPress={() => pressFollow(id, member.full_name)} />
        {p.status === 'requested' ? <Text style={styles.sub}>İsteğin gönderildi. Kabul edince takip başlar.</Text> : null}
        <ErrorText>{actionError}</ErrorText>
      </View>
      {!canSee || view.hidden ? (
        <PrivateNotice privacy={p.privacy} />
      ) : (
        <ProfileDetails personId={id} view={view.view} error={view.error} onRetry={loadStats} />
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
  head: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, marginTop: Bosluk.b12 },
  name: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: Yazi.altBaslik,
    lineHeight: YaziSatir.altBaslik,
    color: Brand.text,
  },
  user: {
    fontFamily: BrandFonts.body,
    fontSize: Yazi.govde,
    color: Brand.textMuted,
    marginTop: Bosluk.b2,
  },
  score: {
    minWidth: 72,
    alignItems: 'center',
    backgroundColor: Brand.yellowSoft,
    borderRadius: Kose.k16,
    paddingVertical: Bosluk.b8,
    paddingHorizontal: Bosluk.b10,
  },
  scoreN: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, color: Brand.yellow },
  scoreL: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  bio: {
    fontFamily: BrandFonts.body,
    fontSize: Yazi.govde,
    lineHeight: YaziSatir.govde,
    color: Brand.text,
    marginTop: Bosluk.b12,
  },
  follow: { alignItems: 'flex-start', gap: Bosluk.b8, marginTop: Bosluk.b12 },
  request: {
    gap: Bosluk.b10,
    marginTop: Bosluk.b14,
    padding: Bosluk.b14,
    borderRadius: Kose.k16,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  requestText: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.govde, color: Brand.text },
  tag: {
    fontFamily: BrandFonts.body,
    fontSize: Yazi.kucuk,
    color: Brand.textMuted,
    backgroundColor: Brand.surfaceRaised,
    borderRadius: Kose.k8,
    paddingHorizontal: Bosluk.b8,
    paddingVertical: 3,
  },
  stats: { flexDirection: 'row', gap: Bosluk.b8, marginTop: Bosluk.b18 },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Bosluk.b10,
    borderRadius: Kose.k12,
    backgroundColor: Brand.surface,
    borderWidth: 1.5,
    borderColor: Brand.line,
  },
  statN: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.altBaslik, color: Brand.text },
  statL: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Bosluk.b12,
    minHeight: 64,
    paddingVertical: Bosluk.b8,
    borderBottomWidth: 1,
    borderBottomColor: Brand.line,
  },
  emoji: { fontSize: Yazi.altBaslik, width: 32, textAlign: 'center' },
  title: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.vurgu, color: Brand.text },
  sub: {
    fontFamily: BrandFonts.body,
    fontSize: Yazi.govde,
    color: Brand.textMuted,
    marginTop: Bosluk.b2,
  },
  status: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: Yazi.govde,
    maxWidth: 120,
    textAlign: 'right',
  },
});
