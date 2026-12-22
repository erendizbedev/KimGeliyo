import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorText } from '@/components/auth-ui';
import { ZodiacBadge } from '@/components/burc/zodiac-badge';
import { KonumRozeti, SevdigiEtkinlikler } from '@/components/profil/profil-ekleri';
import { AppHeader, Body, Screen } from '@/components/drawer/brand-ui';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { DugmeIkonu, GecmisAkisi, ProfilBolum, ProfilKahraman, RozetSirasi, SayiKarti } from '@/components/profil/sevdigim-profil';
import { CizgiDugme, GradyanDugme, GradyanKenarKart, Hap } from '@/components/sevdigim';
import { PrivateNotice } from '@/components/takip/takip-ui';
import { useFollowPress } from '@/components/takip/uye-ui';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { personHistory } from '@/lib/activity';
import { useAuth } from '@/lib/auth';
import { withAllBadges, type StatsView } from '@/lib/badges';
import { dokunus } from '@/lib/dokunus';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { accountService } from '@/lib/kimgeliyo-backend';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { FOLLOW_BUTTON_LABELS, PeopleError } from '@/lib/people-service';

/** İlk anda gösterilen ortak etkinlik sayısı; fazlası "Daha fazla göster" ile açılır. */
const ILK_SATIR = 5;

/**
 * Kişi profili (Sevdiğim Tasarım 52 dili, sunucudan): ortalanmış halkalı avatar, ad, @kullanıcı adı, hakkında;
 * Takip et; gizli profilde yalnızca ad + fotoğraf; açık profilde Etkinlik / Arkadaş / Sosyal puan kartı,
 * ayrıntı hapları, rozetler (GET /users/:id/stats) ve birlikte olunan etkinlikler
 * (yalnızca senin de içinde olduğun etkinlikler görünür). İçerik uzunsa kayar.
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
      <ProfilKahraman
        ad={name}
        kullanici={profile?.username}
        bio={profile?.bio}
        url={profile?.avatar_url}
        adTestID="kisi-ad"
        bioTestID="kisi-bio"
        ek={
          <View style={styles.rozetler}>
            <ZodiacBadge birthDate={profile?.birth_date ?? null} testID="kisi-burc" align="center" />
            <KonumRozeti city={profile?.city} testID="kisi-konum" />
          </View>
        }
      />
      <ProfileDetails favoriler={profile?.favorite_reasons} personId={profile?.id ?? ''} view={myStats} error={myStatsError} onRetry={refreshStats} following={myCounts.following} followers={myCounts.followers} />
    </Screen>
  );
}

/** Sayı kartı, ayrıntı hapları, rozetler ve birlikte olunan etkinlikler. */
function ProfileDetails({
  favoriler,
  personId,
  view,
  error,
  onRetry,
  followers,
  following,
}: {
  favoriler?: readonly string[] | null;
  personId: string;
  view: StatsView | null;
  error: string | null;
  onRetry: () => Promise<unknown>;
  followers?: number | null;
  following?: number | null;
}) {
  const { events } = useKimGeliyo();
  const now = useNow(60_000);
  const [hepsi, setHepsi] = useState(false);
  const items = personHistory(personId, events, now);
  if (error) return <LoadError message={error} onRetry={onRetry} />;
  if (!view) return <Body style={{ marginTop: Bosluk.b18 }}>Yükleniyor…</Body>;
  const stats = view.stats;
  const gorunen = hepsi ? items : items.slice(0, ILK_SATIR);
  return (
    <>
      <SayiKarti
        testID="takip-sayilari"
        ogeler={[
          { n: stats.organized + stats.kept, etiket: 'Etkinlik' },
          { n: following ?? null, etiket: 'Arkadaş', a11y: `${following ?? '-'} takip, ${followers ?? '-'} takipçi` },
          { n: stats.score, etiket: 'Sosyal puan', testID: 'profil-puan', a11y: `Sosyal puan ${stats.score}` },
        ]}
      />
      <SevdigiEtkinlikler keys={favoriler} testID="kisi-sevdigi" />
      <View style={styles.haplar}>
        {followers != null ? <Hap etiket={`${followers} takipçi`} ton="mavi" /> : null}
        <Hap etiket={`Düzenledi ${stats.organized}`} ton="lavanta" />
        <Hap etiket={`Katıldı ${stats.kept}`} ton="nane" />
        <Hap etiket={`Gelmedi ${stats.broke}`} ton="pembe" />
        <Hap etiket={`Katılmadı ${stats.declinedWithExcuse + stats.declinedNoExcuse}`} ton="seftali" />
      </View>

      <ProfilBolum baslik="Rozetler" />
      <RozetSirasi view={view} testID="kisi-rozetler" />

      <ProfilBolum baslik="Birlikte olduğunuz etkinlikler" />
      {!items.length ? <Body style={{ fontSize: Yazi.kart }}>Birlikte olduğunuz bir etkinlik yok.</Body> : null}
      <GecmisAkisi items={gorunen} durumGoster onOpen={(id) => router.push({ pathname: '/etkinlik/[id]', params: { id } })} />
      {items.length > ILK_SATIR && !hepsi ? (
        <CizgiDugme testID="kisi-sayfa" etiket={`Daha fazla göster (${items.length - ILK_SATIR})`} yukseklik={48} onPress={() => setHepsi(true)} style={{ marginTop: Bosluk.b12 }} />
      ) : null}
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
      dokunus(accept ? 'tamam' : 'hafif');
      await load();
    } catch (e) {
      dokunus('olmadi');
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

  const takipOrtak = { testID: 'takip-butonu', etiket: followLabel, yukleniyor: busy, onPress: follow, yukseklik: 48, style: { marginTop: Bosluk.b16 } };
  return (
    <Screen header={<AppHeader />}>
      <ProfilKahraman
        ad={member.full_name}
        kullanici={canSee ? member.username : null}
        bio={canSee ? p.bio : null}
        url={member.avatar_url}
        adTestID="kisi-ad"
        bioTestID="kisi-bio"
        ek={
          <>
            {canSee ? <KonumRozeti city={member.city} testID="kisi-konum" /> : null}
            {p.followsMe && canSee ? (
              <Hap etiket="Seni takip ediyor" ton="nane" ikon="user-check" style={styles.ortala} />
            ) : status === 'requested' ? (
              <Text style={styles.sub}>İsteğin gönderildi. Kabul edince takip başlar.</Text>
            ) : null}
          </>
        }
      />
      {pending ? null : status === 'none' ? (
        <GradyanDugme {...takipOrtak} ikon={<DugmeIkonu ad="user-plus" />} />
      ) : (
        <CizgiDugme {...takipOrtak} />
      )}
      <ErrorText>{actionError}</ErrorText>
      {pending ? (
        <GradyanKenarKart style={{ marginTop: Bosluk.b14 }} testID="kisi-istek">
          <Text style={styles.requestText}>{member.full_name} seni takip etmek istiyor.</Text>
          <View style={styles.yarimlar}>
            <GradyanDugme etiket="Kabul et" ikon={<DugmeIkonu ad="check" />} yukseklik={48} onPress={() => answer(true)} testID="kisi-istek-kabul" style={{ flex: 1 }} />
            <CizgiDugme etiket="Reddet" ikon="x" ikonRengi={Brand.pembe} yukseklik={48} onPress={() => answer(false)} testID="kisi-istek-reddet" style={{ flex: 1 }} />
          </View>
        </GradyanKenarKart>
      ) : null}
      {!canSee || view.hidden ? (
        <PrivateNotice privacy={p.privacy} />
      ) : (
        <ProfileDetails
          favoriler={member.favorite_reasons}
          personId={id}
          view={view.view}
          error={view.error}
          onRetry={loadStats}
          followers={member.followers_count != null ? p.counts.followers : null}
          following={member.followers_count != null ? p.counts.following : null}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  rozetler: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: Bosluk.b8 },
  ortala: { alignSelf: 'center', marginTop: Bosluk.b8 },
  sub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, textAlign: 'center', marginTop: Bosluk.b6 },
  haplar: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b8, marginTop: Bosluk.b12 },
  requestText: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.text },
  yarimlar: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b14 },
});
