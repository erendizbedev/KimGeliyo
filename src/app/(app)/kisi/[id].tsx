import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorText } from '@/components/auth-ui';
import { ZodiacBadge } from '@/components/burc/zodiac-badge';
import { KonumRozeti, SevdigiEtkinlikler } from '@/components/profil/profil-ekleri';
import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import { ListeIskelet } from '@/components/kimgeliyo/iskelet-kart';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { DugmeIkonu, GecmisAkisi, ProfilKahraman, RozetSirasi, SayiKarti, zamanaGoreAyir } from '@/components/profil/sevdigim-profil';
import { BolumBasligi, CizgiDugme, GradyanDugme, GradyanKenarKart, Hap } from '@/components/sevdigim';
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

/** İlk anda gösterilen geçmiş etkinlik sayısı; fazlası "Daha fazla göster" ile açılır. */
const ILK_SATIR = 3;

/**
 * Kişi profili (Sevdiğim Tasarım 52 dili, sunucudan): ortalanmış halkalı avatar, ad, @kullanıcı adı, hakkında;
 * Takip et ya da (takiptesin) Davet et + Takiptesin; gizli profilde yalnızca ad + fotoğraf + açıklama; açık profilde
 * Etkinlik / Arkadaş / Sosyal puan kartı, altında tek satır döküm, sevdiği etkinlikler, rozetler (GET /users/:id/stats)
 * ve birlikte olunan etkinlikler: yaklaşanlar ayrı, geçmişler ayrı (yalnızca senin de içinde olduğun etkinlikler görünür).
 */
export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { selfId } = useKimGeliyo();
  const pid = String(id ?? '');
  if (!pid) {
    return (
      <Screen header={<AppHeader />}>
        <KisiYok />
      </Screen>
    );
  }
  return pid === selfId ? <SelfProfile /> : <MemberProfile id={pid} />;
}

/** Silinmiş hesap ya da bozuk bağlantı: çıkmaz sokak yerine Arkadaşlar'a dönüş. */
function KisiYok() {
  return (
    <BosDurumKarti
      testID="kisi-yok"
      ikon="user-x"
      ton="seftali"
      baslik="Bu kişi bulunamadı"
      aciklama="Hesabını kapatmış ya da açtığın bağlantı eskimiş olabilir."
      eylemler={<GradyanDugme testID="kisi-arkadaslara-don" etiket="Arkadaşlara dön" ikon={<DugmeIkonu ad="users" />} yukseklik={52} onPress={() => router.navigate('/arkadaslar')} />}
    />
  );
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
      <ProfileDetails kendi favoriler={profile?.favorite_reasons} personId={profile?.id ?? ''} view={myStats} error={myStatsError} onRetry={refreshStats} following={myCounts.following} followers={myCounts.followers} />
    </Screen>
  );
}

/** Sayı kartı, tek satır döküm, sevdiği etkinlikler, rozetler ve birlikte olunan etkinlikler. */
function ProfileDetails({
  kendi,
  favoriler,
  personId,
  view,
  error,
  onRetry,
  followers,
  following,
}: {
  /** Kendi sayfan: başlıklar "birlikte" demez. */
  kendi?: boolean;
  favoriler?: readonly string[] | null;
  personId: string;
  view: StatsView | null;
  error: string | null;
  onRetry: () => Promise<unknown>;
  followers?: number | null;
  following?: number | null;
}) {
  const { events, eventsStatus } = useKimGeliyo();
  const now = useNow(60_000);
  const [hepsi, setHepsi] = useState(false);
  const { yaklasan, gecmis } = zamanaGoreAyir(personHistory(personId, events, now), now);
  if (error)
    return (
      <View style={styles.bosluk}>
        <LoadError message={error} onRetry={onRetry} />
      </View>
    );
  if (!view)
    return (
      <View style={styles.bosluk}>
        <ListeIskelet adet={3} etiket="Profil yükleniyor" />
      </View>
    );
  const stats = view.stats;
  const gorunen = hepsi ? gecmis : gecmis.slice(0, ILK_SATIR);
  const etkinligiAc = (id: string) => router.push({ pathname: '/etkinlik/[id]', params: { id } });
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
      {/* Eski beş renkli hap yerine sessiz tek satır döküm. */}
      <Text style={styles.dokum} testID="kisi-dokum" maxFontSizeMultiplier={1.3}>
        {[
          `Düzenledi ${stats.organized}`,
          `Katıldı ${stats.kept}`,
          `Gelmedi ${stats.broke}`,
          `Katılmadı ${stats.declinedWithExcuse + stats.declinedNoExcuse}`,
        ]
          .map((x) => x.replace(' ', '\u00A0'))
          .join(' · ')}
      </Text>
      <SevdigiEtkinlikler keys={favoriler} testID="kisi-sevdigi" />

      <BolumBasligi baslik="Rozetler" />
      <RozetSirasi view={view} testID="kisi-rozetler" />

      {yaklasan.length ? (
        <>
          <BolumBasligi baslik={kendi ? 'Yaklaşan etkinlikler' : 'Birlikte gideceğiniz etkinlikler'} />
          <GecmisAkisi items={yaklasan} durumGoster onOpen={etkinligiAc} />
        </>
      ) : null}
      {gecmis.length ? (
        <>
          <BolumBasligi baslik={kendi ? 'Geçmiş etkinlikler' : 'Birlikte olduğunuz etkinlikler'} />
          <GecmisAkisi items={gorunen} durumGoster onOpen={etkinligiAc} />
        </>
      ) : null}
      {gecmis.length > ILK_SATIR && !hepsi ? (
        <CizgiDugme testID="kisi-sayfa" etiket={`Daha fazla göster (${gecmis.length - ILK_SATIR})`} yukseklik={52} onPress={() => setHepsi(true)} style={styles.dahaFazla} />
      ) : null}
      {!gecmis.length && !yaklasan.length && eventsStatus === 'ready' ? (
        <View style={styles.bosluk}>
          <BosDurumKarti
            testID="kisi-etkinlik-yok"
            ikon="calendar-days"
            baslik={kendi ? 'Henüz etkinliğin yok' : 'Henüz birlikte etkinliğiniz yok'}
            aciklama={kendi ? 'İlk etkinliğini oluştur, arkadaşlarını topla.' : 'Birlikte bir etkinlikte buluşunca burada görünür.'}
            eylemler={
              <CizgiDugme testID="kisi-etkinlik-olustur" etiket="Etkinlik oluştur" ikon="plus" yukseklik={52} onPress={() => router.push('/yeni-etkinlik')} />
            }
          />
        </View>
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
        {state.loading && !state.notFound ? <ListeIskelet adet={4} tur="kart" etiket="Profil yükleniyor" testID="kisi-yukleniyor" /> : null}
        {state.notFound ? <KisiYok /> : null}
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
  // Tik karakteri yerine ikon: "Takiptesin" (dokununca onaylı "Takibi bırak"), "İstek gönderildi" (dokununca geri alma).
  const followLabel =
    status === 'none' ? (p.followsMe ? 'Sen de takip et' : canSee ? 'Takip et' : 'Takip isteği gönder') : FOLLOW_BUTTON_LABELS[status].replace(' ✓', '');
  const takipciSayisi = canSee && member.followers_count != null && p.counts.followers != null ? `${p.counts.followers.toLocaleString('tr-TR')} takipçi` : null;

  const takipOrtak = { testID: 'takip-butonu', etiket: followLabel, yukleniyor: busy, onPress: follow, yukseklik: 52 };
  return (
    <Screen header={<AppHeader />}>
      <ProfilKahraman
        ad={member.full_name}
        kullanici={canSee ? member.username : null}
        kullaniciEk={takipciSayisi}
        bio={canSee ? p.bio : null}
        url={member.avatar_url}
        adTestID="kisi-ad"
        bioTestID="kisi-bio"
        ek={
          canSee && (p.followsMe || member.city) ? (
            <View style={styles.rozetler}>
              {p.followsMe ? <Hap etiket="Seni takip ediyor" ton="nane" /> : null}
              <KonumRozeti city={member.city} testID="kisi-konum" />
            </View>
          ) : null
        }
      />
      {pending ? null : status === 'none' ? (
        <GradyanDugme {...takipOrtak} ikon={<DugmeIkonu ad="user-plus" />} style={styles.eylem} />
      ) : status === 'following' ? (
        <View style={[styles.yarimlar, styles.eylem]}>
          <GradyanDugme
            testID="kisi-davet"
            etiket="Davet et"
            ikon={<DugmeIkonu ad="calendar-days" />}
            yukseklik={52}
            onPress={() => router.push({ pathname: '/yeni-etkinlik', params: { davetli: id } })}
            style={styles.yarim}
          />
          <CizgiDugme {...takipOrtak} ikon="user-check" ikonRengi={Brand.nane} style={styles.yarim} />
        </View>
      ) : (
        <>
          <CizgiDugme {...takipOrtak} ikon="clock" ikonRengi={Brand.seftali} style={styles.eylem} />
          <Text style={styles.sub} maxFontSizeMultiplier={1.3}>
            Kabul edince takip başlar. İsteği geri almak için düğmeye dokun.
          </Text>
        </>
      )}
      <ErrorText>{actionError}</ErrorText>
      {pending ? (
        <GradyanKenarKart dolgu={Bosluk.b16} style={styles.eylem} testID="kisi-istek">
          <Text style={styles.requestText} maxFontSizeMultiplier={1.3}>
            Seni takip etmek istiyor
          </Text>
          <View style={styles.yarimlar}>
            <GradyanDugme etiket="Kabul et" ikon={<DugmeIkonu ad="check" />} yukseklik={52} onPress={() => answer(true)} testID="kisi-istek-kabul" style={styles.yarim} />
            <CizgiDugme etiket="Reddet" ikon="x" renk={Brand.pembe} yukseklik={52} onPress={() => answer(false)} testID="kisi-istek-reddet" style={styles.yarim} />
          </View>
        </GradyanKenarKart>
      ) : null}
      {!canSee || view.hidden ? (
        <View style={styles.bosluk}>
          <BosDurumKarti
            testID="gizli-profil"
            ikon="lock"
            baslik="Bu profil gizli"
            aciklama={
              p.privacy === 'followers'
                ? 'Hakkında yazısı, puanı, rozetleri ve etkinlikleri yalnız takipçilerine açık. İsteğin kabul edilince görürsün.'
                : 'Hakkında yazısı, puanı, rozetleri ve etkinlikleri yalnız kendisine açık.'
            }
          />
        </View>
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
  rozetler: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: Bosluk.b6, marginTop: Bosluk.b6 },
  sub: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, textAlign: 'center', marginTop: Bosluk.b8 },
  dokum: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, textAlign: 'center', marginTop: Bosluk.b8 },
  bosluk: { marginTop: Bosluk.b14 },
  eylem: { marginTop: Bosluk.b12 },
  dahaFazla: { marginTop: Bosluk.b10 },
  requestText: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, lineHeight: 24, color: Brand.text, textAlign: 'center', marginBottom: Bosluk.b12 },
  yarimlar: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10 },
  yarim: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
});
