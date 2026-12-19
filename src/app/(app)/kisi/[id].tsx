import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ZodiacBadge } from '@/components/burc/zodiac-badge';
import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { BadgeIcon } from '@/components/kimgeliyo/badge-icon';
import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { usePeople } from '@/components/kimgeliyo/person';
import { ListeKarti, Sayfalayici, SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { KartEtiketi, YeniKart } from '@/components/kimgeliyo/yeni-ui';
import { PrivateNotice } from '@/components/takip/takip-ui';
import { UyeAvatar, useFollowPress } from '@/components/takip/uye-ui';
import { ErrorText } from '@/components/auth-ui';
import { Dugme } from '@/components/ui/dugme';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { HISTORY_LABELS, personHistory, type HistoryStatus } from '@/lib/activity';
import { useAuth } from '@/lib/auth';
import { withAllBadges, type StatsView } from '@/lib/badges';
import { formatEventDate } from '@/lib/date-utils';
import { useFollow } from '@/lib/follow-context';
import { accountService } from '@/lib/kimgeliyo-backend';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { errorToMessage } from '@/lib/errors';
import { FOLLOW_BUTTON_LABELS, PeopleError } from '@/lib/people-service';
import { Bosluk, Kose } from '@/constants/olcu';

const STATUS_COLOR: Record<HistoryStatus, string> = {
  organized: Brand.yellow,
  came: Brand.success,
  noShow: Brand.danger,
  excused: Brand.textMuted,
  declined: Brand.danger,
  going: Brand.success,
  pending: Brand.warning,
  unmarked: Brand.textMuted,
};

/** Satırın sağındaki kısa durum (tam hali erişilebilirlik etiketinde). */
const STATUS_SHORT: Record<HistoryStatus, string> = {
  organized: 'Düzenledi',
  came: 'Katıldı',
  noShow: 'Gelmedi',
  excused: 'Mazeretli',
  declined: 'Katılmadı',
  going: 'Geliyor',
  pending: 'Bekliyor',
  unmarked: 'Yoklamasız',
};

/** Bir sayfadaki ortak organizasyon satırı: ekran kaydırılmaz, fazlası sayfalanır. */
const SAYFA_SATIR = 3;

/**
 * Kişi profili (sunucudan, yeni-1 tasarım 13): Takip et; gizli profilde yalnızca ad + fotoğraf; açık profilde
 * sayılar, sosyal puan ve son rozet (GET /users/:id/stats), birlikte olunan organizasyonlar
 * (yalnızca senin de içinde olduğun etkinlikler görünür). Kaydırma yok; liste sayfalanır.
 */
export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { selfId } = useKimGeliyo();
  const pid = String(id ?? '');
  if (!pid) {
    return (
      <Screen sigdir header={<AppHeader />} footer={<SiteYazisi />}>
        <Body>Kişi bulunamadı.</Body>
      </Screen>
    );
  }
  return pid === selfId ? <SelfProfile /> : <MemberProfile id={pid} />;
}

/** Kendi profilin (başkalarının gördüğü gibi). */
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
    <Screen sigdir header={<AppHeader />} footer={<SiteYazisi />}>
      <ProfileHead person={{ full_name: name, avatar_url: profile?.avatar_url ?? null }} username={profile?.username} extra={<ZodiacBadge birthDate={profile?.birth_date ?? null} testID="kisi-burc" />} />
      <CountsLine followers={myCounts.followers} following={myCounts.following} bio={profile?.bio} />
      <ProfileDetails personId={profile?.id ?? ''} view={myStats} error={myStatsError} onRetry={refreshStats} />
    </Screen>
  );
}

/** Üst kısım: 72'lik avatar (sarı halka), Anton ad, @kullanıcı adı, altında çip. */
function ProfileHead({ person, username, extra }: { person: { full_name: string; avatar_url: string | null }; username?: string | null; extra?: ReactNode }) {
  return (
    <View style={styles.head}>
      <View style={styles.avHalka}>
        <UyeAvatar person={person} size={76} />
      </View>
      <View style={{ flex: 1, gap: Bosluk.b2 }}>
        <Text style={styles.name} numberOfLines={2} testID="kisi-ad" maxFontSizeMultiplier={1.15}>
          {person.full_name}
        </Text>
        {username ? <Text style={styles.user}>@{username}</Text> : null}
        {extra}
      </View>
    </View>
  );
}

/** "4 takipçi · 6 takip" ve (varsa) tek satırlık hakkında yazısı. */
function CountsLine({ followers, following, bio }: { followers?: number | null; following?: number | null; bio?: string | null }) {
  return (
    <>
      {followers != null && following != null ? (
        <Text style={styles.counts} testID="takip-sayilari" accessibilityLabel={`${followers} takipçi, ${following} takip`}>
          {followers} takipçi · {following} takip
        </Text>
      ) : null}
      {bio ? (
        <Text style={styles.bio} testID="kisi-bio" numberOfLines={2}>
          {bio}
        </Text>
      ) : null}
    </>
  );
}

/** Sayılar, sosyal puan kartı ve ortak organizasyonlar. */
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
  const [sayfa, setSayfa] = useState(0);
  const items = personHistory(personId, events, now);
  if (error) return <LoadError message={error} onRetry={onRetry} />;
  if (!view) return <Body style={{ marginTop: Bosluk.b18 }}>Yükleniyor…</Body>;
  const stats = view.stats;
  const rozet = view.badges[view.badges.length - 1];
  const sayfaSayisi = Math.max(1, Math.ceil(items.length / SAYFA_SATIR));
  const sf = Math.min(sayfa, sayfaSayisi - 1);
  const gorunen = items.slice(sf * SAYFA_SATIR, sf * SAYFA_SATIR + SAYFA_SATIR);
  return (
    <>
      <YeniKart style={styles.stats}>
        <Stat n={stats.organized} label="Düzenledi" />
        <View style={styles.statAyrac} />
        <Stat n={stats.kept} label="Katıldı" />
        <View style={styles.statAyrac} />
        <Stat n={stats.broke} label="Gelmedi" />
        <View style={styles.statAyrac} />
        <Stat n={stats.declinedWithExcuse + stats.declinedNoExcuse} label="Katılmadı" />
      </YeniKart>

      <YeniKart odak style={{ marginTop: Bosluk.b14 }}>
        <KartEtiketi>Sosyal puan</KartEtiketi>
        <View style={styles.puanSatir}>
          <Text testID="profil-puan" style={styles.puan} maxFontSizeMultiplier={1.2} accessibilityLabel={`Sosyal puan ${stats.score}`}>
            {stats.score}
          </Text>
          <View style={styles.rozet} testID="kisi-rozetler">
            {rozet ? <BadgeIcon badgeKey={rozet.key} earned size={40} /> : <Icon name="shield" size={26} color={Brand.textFaint} />}
            <View style={{ flex: 1 }}>
              <Text style={styles.rozetAd} numberOfLines={1}>
                {rozet ? rozet.name : 'Henüz rozet yok'}
              </Text>
              <Text style={styles.rozetAlt} numberOfLines={1}>
                Sözünü tutmaya göre
              </Text>
            </View>
          </View>
        </View>
      </YeniKart>

      <Text style={styles.altBaslik}>Birlikte olduğunuz organizasyonlar</Text>
      {!items.length ? <Body style={{ fontSize: Yazi.metin }}>Birlikte olduğunuz bir organizasyon yok.</Body> : null}
      {gorunen.length ? (
        <ListeKarti>
          {gorunen.map(({ event: e, status, excuse }) => {
            const by = status === 'organized' ? null : (people(e.ownerId)?.name ?? e.owner.full_name);
            return (
              <Pressable
                key={e.id}
                onPress={() => router.push({ pathname: '/etkinlik/[id]', params: { id: e.id } })}
                accessibilityRole="button"
                accessibilityLabel={`${e.title}, ${formatEventDate(e.startsAt)}, ${HISTORY_LABELS[status]}${by ? `, düzenleyen ${by}` : ''}${excuse && status === 'excused' ? `, mazeret: ${excuse}` : ''}`}
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: Brand.surfaceRaised }]}>
                <ReasonBadge reason={e.reason} size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.title} numberOfLines={1}>
                    {e.title}
                  </Text>
                  <View style={styles.altSatir}>
                    <Text style={[styles.sub, { flex: 1 }]} numberOfLines={1}>
                      {formatEventDate(e.startsAt)}
                    </Text>
                    <View style={styles.durum}>
                      <View style={[styles.durumNokta, { backgroundColor: STATUS_COLOR[status] }]} />
                      <Text style={[styles.status, { color: STATUS_COLOR[status] }]} numberOfLines={1}>
                        {STATUS_SHORT[status]}
                      </Text>
                    </View>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </ListeKarti>
      ) : null}
      <Sayfalayici sayfa={sf} toplam={sayfaSayisi} onChange={setSayfa} testID="kisi-sayfa" />
    </>
  );
}

type StatsState = { id: string; view: StatsView | null; error: string | null; hidden: boolean };

/** Kim Geliyo üyesinin profili: sunucudan yüklenir; gizlilik kuralını sunucu uygular. */
function MemberProfile({ id }: { id: string }) {
  const { person: followView, serverPerson, loadPerson, requests, acceptRequest, rejectRequest } = useFollow();
  const [state, setState] = useState<{ loading: boolean; error: string; notFound: boolean }>({ loading: true, error: '', notFound: false });
  const [stats, setStats] = useState<StatsState>({ id: '', view: null, error: null, hidden: false });
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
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
      <Screen sigdir header={<AppHeader />} footer={<SiteYazisi />}>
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

  async function follow() {
    if (busy) return;
    setBusy(true);
    try {
      await pressFollow(id, member!.full_name);
    } finally {
      setBusy(false);
    }
  }

  const status = p.status;
  const followLabel = status === 'none' ? (p.followsMe ? 'Sen de takip et' : canSee ? 'Takip et' : 'Takip isteği gönder') : FOLLOW_BUTTON_LABELS[status];
  const followA11y =
    status === 'following' ? 'Takiptesin. Takibi bırakmak için dokun.' : status === 'requested' ? 'Takip isteği gönderildi. Geri almak için dokun.' : 'Takip et. Takip isteği gönderir.';

  return (
    <Screen
      sigdir
      header={<AppHeader />}
      footer={
        <View style={{ gap: Bosluk.b4 }}>
          <ErrorText>{actionError}</ErrorText>
          {pending ? null : (
            <Dugme
              testID="takip-butonu"
              tur={status === 'none' ? 'ana' : 'ikinci'}
              etiket={followLabel}
              yukleniyor={busy}
              accessibilityLabel={followA11y}
              ikon={status === 'none' ? <Icon name="user-plus" size={20} color={Brand.black} /> : null}
              onPress={follow}
            />
          )}
          <SiteYazisi />
        </View>
      }>
      <ProfileHead
        person={member}
        username={canSee ? member.username : null}
        extra={
          p.followsMe && canSee ? (
            <View style={styles.tag}>
              <Icon name="user-check" size={14} color={Brand.success} />
              <Text style={styles.tagText}>Seni takip ediyor</Text>
            </View>
          ) : status === 'requested' ? (
            <Text style={styles.sub}>İsteğin gönderildi. Kabul edince takip başlar.</Text>
          ) : null
        }
      />
      {canSee ? <CountsLine followers={member.followers_count != null ? p.counts.followers : null} following={member.followers_count != null ? p.counts.following : null} bio={p.bio} /> : null}
      {pending ? (
        <YeniKart odak style={{ marginTop: Bosluk.b14 }} testID="kisi-istek">
          <KartEtiketi sari>Takip isteği</KartEtiketi>
          <Text style={styles.requestText}>{member.full_name} seni takip etmek istiyor.</Text>
          <View style={styles.yarimlar}>
            <Dugme tur="ikinci" etiket="Reddet" yukseklik={48} onPress={() => answer(false)} testID="kisi-istek-reddet" style={{ flex: 1 }} />
            <Dugme etiket="Kabul et" yukseklik={48} onPress={() => answer(true)} testID="kisi-istek-kabul" style={{ flex: 1.4 }} />
          </View>
        </YeniKart>
      ) : null}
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
    <View style={styles.stat} accessible accessibilityLabel={`${n} ${label}`}>
      <Text style={styles.statN} maxFontSizeMultiplier={1.2}>
        {n}
      </Text>
      <Text style={styles.statL} maxFontSizeMultiplier={1.2} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b16, marginTop: Bosluk.b12 },
  avHalka: { padding: 3, borderRadius: 44, borderWidth: 2, borderColor: Brand.yellow },
  name: { fontFamily: BrandFonts.display, fontSize: Yazi.sayac, lineHeight: 36, letterSpacing: 0.3, color: Brand.text },
  user: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  counts: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b14 },
  bio: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.text, marginTop: Bosluk.b6 },
  tag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: Bosluk.b6, marginTop: Bosluk.b6, paddingHorizontal: Bosluk.b10, paddingVertical: Bosluk.b4, borderRadius: Kose.k12, backgroundColor: Brand.successSurface },
  tagText: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.success },
  stats: { flexDirection: 'row', alignItems: 'center', marginTop: Bosluk.b14, paddingVertical: Bosluk.b12, paddingHorizontal: Bosluk.b4 },
  stat: { flex: 1, alignItems: 'center' },
  statAyrac: { width: 1, height: 36, backgroundColor: Brand.line },
  statN: { fontFamily: BrandFonts.display, fontSize: Yazi.sayac, lineHeight: 36, color: Brand.text },
  statL: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  puanSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b16 },
  puan: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: 48, color: Brand.text, minWidth: 80 },
  rozet: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10 },
  rozetAd: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  rozetAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: Bosluk.b2 },
  altBaslik: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text, marginTop: Bosluk.b18, marginBottom: Bosluk.b10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 64, paddingVertical: Bosluk.b8, paddingHorizontal: Bosluk.b14 },
  title: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  sub: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted },
  altSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, marginTop: Bosluk.b2 },
  durum: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b6, maxWidth: 110 },
  durumNokta: { width: 8, height: 8, borderRadius: Kose.k4 },
  status: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk },
  requestText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  yarimlar: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b12 },
});
