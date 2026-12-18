import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { BirthDateField } from '@/components/burc/birth-date-picker';
import { ZodiacBadge } from '@/components/burc/zodiac-badge';
import { AppHeader } from '@/components/drawer/brand-ui';
import { useAltMenuBoslugu } from '@/components/kimgeliyo/yuzen-menu';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { BadgeRow } from '@/components/kimgeliyo/badge-row';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { Icon, ReasonBadge } from '@/components/kimgeliyo/icon';
import { SatirKarti, SatirIkonu } from '@/components/ana-sayfa/ortak';
import type { KimGeliyoEvent } from '@/lib/kimgeliyo-service';
import type { BadgeRule } from '@/lib/badges';
import { PremiumTag } from '@/components/kimgeliyo/premium-lock';
import { openPerson } from '@/components/kimgeliyo/person';
import { KlavyeGuvenliAlan } from '@/components/klavye-alani';
import { ProfilIkon } from '@/components/profil/profil-ikon';
import { GecmisKartlari } from '@/components/profil/zaman-cizelgesi';
import { UyeAvatar } from '@/components/takip/uye-ui';

import { ErrorText, Field, InfoText, PrimaryButton } from '@/components/auth-ui';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { useKlavyeKaydirma } from '@/hooks/use-klavye';
import { useNow } from '@/hooks/use-now';
import { personHistory } from '@/lib/activity';
import { profilBaglantisi } from '@/lib/paylasim-baglantisi';
import { useAuth } from '@/lib/auth';
import { pickAvatar, prepareAvatar } from '@/lib/avatar';
import type { PersonStats } from '@/lib/badges';
import { errorToMessage } from '@/lib/errors';
import { findReason } from '@/lib/event-reasons';
import { useFollow } from '@/lib/follow-context';
import type { ProfilePrivacy } from '@/lib/follow-service';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { yilOzeti, type YilOzeti } from '@/lib/yil-ozeti';
import { BIO_MAX, isValidUsername, normalizeBio, normalizeUsername, USERNAME_RULE_MESSAGE } from '@/lib/validation';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

/** Profil ekranındaki gizlilik satırı (Ayarlar'da değişir). */
const PRIVACY_SUMMARY: Record<ProfilePrivacy, string> = {
  public: 'Herkese açık',
  followers: 'Takipçilere açık',
  private: 'Gizli',
};

const EMPTY_STATS: PersonStats = {
  score: 0,
  invited: 0,
  organized: 0,
  kept: 0,
  broke: 0,
  declinedWithExcuse: 0,
  declinedNoExcuse: 0,
  organizers: 0,
  keepRate: 0,
};

/**
 * Profil (tasarım 30 · yıl özeti): parıltılı kahraman alanı (halkalı fotoğraf, ad, @kullanıcı adı, burç),
 * hakkında, rozetler, sayılar, "{yıl} ÖZETİN" kutuları, Geçmiş kartları ve gizlilik satırı. Ayarlar ⚙ ile ayrı sayfada.
 * Profil, fotoğraf, puan ve rozetler sunucudan (/auth/me, /me/avatar, /me/stats); yıl özeti telefonda etkinliklerden.
 */
export default function ProfileScreen() {
  const { session, profile, updateProfile, setAvatar, removeAvatar } = useAuth();
  // Klavye açılınca odaktaki kutu klavyenin üstüne kayar.
  const { ref: kaydirmaRef, onScroll, scrollEventThrottle } = useKlavyeKaydirma();
  const altMenu = useAltMenuBoslugu();
  const { myCounts, myPrivacy } = useFollow();
  const { events, eventsStatus, selfId: rawSelfId, myStats, myStatsError, refreshStats, premium } = useKimGeliyo();
  useFocusEffect(
    useCallback(() => {
      void refreshStats();
    }, [refreshStats]),
  );
  const selfId = rawSelfId ?? session?.userId ?? '';
  const now = useNow(60_000);
  const { duzenle, v: secenek } = useLocalSearchParams<{ duzenle?: string; v?: string }>();
  // Görsel seçenek (315/316/317): yalnız tasarım önizlemesi; seçim gelene kadar main'e girmez.
  const V = secenek === '315' || secenek === '316' || secenek === '317' ? secenek : null;
  // Ayarlar > Profili düzenle: sayfa düzenleme kipinde açılır.
  const [editing, setEditing] = useState(duzenle === '1');
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [birthDate, setBirthDate] = useState<string | null>(profile?.birth_date ?? null);
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function onChangePhoto() {
    if (!session || photoLoading) return;
    setError('');
    setInfo('');
    try {
      const asset = await pickAvatar();
      if (!asset) return;
      setPhotoLoading(true);
      // 256 px JPEG'e küçültülüp sunucuya yüklenir; telefonda kopyası tutulmaz.
      await setAvatar(await prepareAvatar(asset));
      setInfo('Fotoğraf güncellendi.');
    } catch (e) {
      setError(errorToMessage(e, 'Fotoğraf kaydedilemedi.'));
    } finally {
      setPhotoLoading(false);
    }
  }

  async function onRemovePhoto() {
    if (!session || photoLoading) return;
    setError('');
    setInfo('');
    setPhotoLoading(true);
    try {
      await removeAvatar();
      setInfo('Fotoğraf kaldırıldı.');
    } catch (e) {
      setError(errorToMessage(e, 'Fotoğraf kaldırılamadı.'));
    } finally {
      setPhotoLoading(false);
    }
  }

  function startEdit() {
    setFullName(profile?.full_name ?? '');
    setUsername(profile?.username ?? '');
    setBirthDate(profile?.birth_date ?? null);
    setBio(profile?.bio ?? '');
    setError('');
    setInfo('');
    setEditing(true);
  }

  async function onSave() {
    if (!session || saving) return;
    setError('');
    setInfo('');
    const name = fullName.trim();
    const uname = normalizeUsername(username);
    if (!name) return setError('Adını yaz.');
    if (!isValidUsername(uname)) return setError(USERNAME_RULE_MESSAGE);
    const about = normalizeBio(bio);
    if (about.length > BIO_MAX) return setError(`Hakkında yazısı en fazla ${BIO_MAX} karakter olabilir.`);
    setSaving(true);
    try {
      await updateProfile({ full_name: name, username: uname, bio: about, birth_date: birthDate });
      setEditing(false);
      setInfo('Profil kaydedildi.');
    } catch (e) {
      setError(errorToMessage(e, 'Profil kaydedilemedi.'));
    } finally {
      setSaving(false);
    }
  }

  const initial = (profile?.full_name ?? profile?.username ?? '?').charAt(0).toLocaleUpperCase('tr');
  const stats = myStats?.stats ?? EMPTY_STATS;
  const recent = personHistory(selfId, events, now).slice(0, 8);
  const ozet = yilOzeti(selfId, events, now);

  const avatar = (
    <Pressable
      testID="profil-foto"
      onPress={onChangePhoto}
      disabled={photoLoading}
      accessibilityRole="button"
      accessibilityLabel="Fotoğrafı değiştir"
      style={styles.avatarWrap}>
      {/* Sarıdan pembeye halka (tasarım 30) */}
      <Svg style={StyleSheet.absoluteFill} width={HALKA} height={HALKA}>
        <Defs>
          <LinearGradient id="halka" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={Brand.yellow} />
            <Stop offset="1" stopColor={PEMBE} />
          </LinearGradient>
        </Defs>
        {/* Premium vurgusu: sarı-pembe halka yalnız Premium üyede; ücretsizde sade gri halka. */}
        <Circle cx={HALKA / 2} cy={HALKA / 2} r={HALKA / 2 - 2} stroke={premium.isPremium ? 'url(#halka)' : Brand.line} strokeWidth={premium.isPremium ? 3.5 : 2} fill="none" />
      </Svg>
      {profile?.avatar_url ? (
        <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.avatarEmpty]}>
          <Text style={styles.initial}>{initial}</Text>
        </View>
      )}
      <View style={styles.camera}>
        <ProfilIkon ad="kamera" size={16} color={Brand.black} />
      </View>
    </Pressable>
  );

  const gear = (
    <Pressable
      testID="profil-ayarlar"
      onPress={() => router.push('/ayarlar')}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel="Ayarlar"
      style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <ProfilIkon ad="ayar" size={24} color={Brand.text} />
    </Pressable>
  );

  return (
    <KlavyeGuvenliAlan style={styles.safe}>
      <AppHeader back={false} right={<>{gear}<ZilDugmesi /></>} />
      <ScrollView
        ref={kaydirmaRef}
        onScroll={onScroll}
        scrollEventThrottle={scrollEventThrottle}
        contentContainerStyle={[styles.scroll, altMenu ? { paddingBottom: altMenu + 24 } : null]}
        keyboardShouldPersistTaps="handled">
        {editing ? (
          <>
            <View style={{ alignItems: 'center', gap: Bosluk.b6 }}>
              {avatar}
              {profile?.avatar_url ? (
                <Pressable testID="profil-foto-kaldir" onPress={onRemovePhoto} disabled={photoLoading} hitSlop={8} accessibilityRole="button">
                  <Text style={styles.link}>Fotoğrafı kaldır</Text>
                </Pressable>
              ) : null}
            </View>
            <View style={styles.form}>
              <Field testID="profil-ad" label="Ad Soyad" value={fullName} onChangeText={setFullName} maxLength={80} />
              <Field
                testID="profil-kullanici"
                label="Kullanıcı adı"
                value={username}
                onChangeText={(t) => setUsername(t.toLowerCase())}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <BirthDateField value={birthDate} onChange={setBirthDate} testID="profil-dogum" />
              <Field
                testID="profil-bio"
                label={`Hakkında (${bio.length}/${BIO_MAX})`}
                value={bio}
                onChangeText={setBio}
                maxLength={BIO_MAX}
                multiline
                placeholder="Kendinden kısaca bahset"
                style={styles.bioInput}
              />
            </View>
            <View style={styles.actions}>
              <ErrorText>{error}</ErrorText>
              <InfoText>{info}</InfoText>
              <PrimaryButton testID="profil-kaydet" title="Kaydet" onPress={onSave} loading={saving} />
              <PrimaryButton title="Vazgeç" variant="text" onPress={() => setEditing(false)} />
            </View>
          </>
        ) : (
          <>
            {V === '315' ? (
              <>
                {/* 315: sarı kimlik kartı (300 odak kartı dili), ferah */}
                <View style={styles.sariKart}>
                  <View style={styles.sariUst}>
                    <View style={styles.siyahHalka}>{avatar}</View>
                    <View style={styles.sariMetin}>
                      <Text style={styles.sariAd} numberOfLines={2}>{profile?.full_name}</Text>
                      <Text style={styles.sariKullanici} numberOfLines={1}>@{profile?.username}</Text>
                    </View>
                  </View>
                  <View style={styles.etiketSatir}>
                    <ZodiacBadge birthDate={profile?.birth_date} align="flex-start" />
                    {premium.isPremium ? <PremiumTag /> : null}
                  </View>
                  <View style={styles.sayac}>
                    <SayiKutu n={stats.score} ad="puan" sari />
                    <SayiKutu n={myCounts.followers} ad="takipçi" />
                    <SayiKutu n={myCounts.following} ad="takip" />
                    <SayiKutu n={stats.organized + stats.kept} ad="etkinlik" />
                  </View>
                </View>
                {profile?.bio ? <Text style={styles.ferahBio}>{profile.bio}</Text> : null}
                <View style={styles.ikiDugme}>
              <Pressable
                testID="profil-duzenle"
                onPress={startEdit}
                accessibilityRole="button"
                style={({ pressed }) => [styles.griDugme, pressed && { backgroundColor: Brand.surfaceRaised }]}>
                <Text style={styles.griDugmeYazi}>Profili düzenle</Text>
              </Pressable>
              <Pressable
                testID="profil-paylas"
                onPress={() => {
                  if (selfId) void Share.share({ message: profilBaglantisi(selfId) }).catch(() => {});
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.griDugme, pressed && { backgroundColor: Brand.surfaceRaised }]}>
                <Text style={styles.griDugmeYazi}>Paylaş</Text>
              </Pressable>
            </View>
              </>
            ) : V === '316' ? (
              <>
                {/* 316: ortalı, büyük boşluklu kimlik; her bilgi kendi satırında */}
                <View style={styles.ortaKimlik}>
                  {avatar}
                  <Text style={[styles.buyukAd, { textAlign: 'center' }]} numberOfLines={2}>{profile?.full_name}</Text>
                  <Text style={styles.username} numberOfLines={1}>@{profile?.username}</Text>
                  <View style={styles.etiketSatir}>
                    {premium.isPremium ? <PremiumTag /> : null}
                    <ZodiacBadge birthDate={profile?.birth_date} align="center" />
                  </View>
                  {profile?.bio ? <Text style={[styles.ferahBio, { textAlign: 'center' }]}>{profile.bio}</Text> : null}
                </View>
                <View style={styles.ikiDugme}>
              <Pressable
                testID="profil-duzenle"
                onPress={startEdit}
                accessibilityRole="button"
                style={({ pressed }) => [styles.griDugme, pressed && { backgroundColor: Brand.surfaceRaised }]}>
                <Text style={styles.griDugmeYazi}>Profili düzenle</Text>
              </Pressable>
              <Pressable
                testID="profil-paylas"
                onPress={() => {
                  if (selfId) void Share.share({ message: profilBaglantisi(selfId) }).catch(() => {});
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.griDugme, pressed && { backgroundColor: Brand.surfaceRaised }]}>
                <Text style={styles.griDugmeYazi}>Paylaş</Text>
              </Pressable>
            </View>
                <View style={[styles.sayac, { marginTop: Bosluk.b24 }]}>
                  <SayiKutu n={myCounts.followers} ad="takipçi" koyu />
                  <SayiKutu n={myCounts.following} ad="takip" koyu />
                  <SayiKutu n={stats.organized + stats.kept} ad="etkinlik" koyu />
                </View>
              </>
            ) : V === '317' ? (
              <>
                {/* 317: ad sayfa başlığı gibi; altında satırlar, sarı puan kartı */}
                <Text style={styles.buyukAd} numberOfLines={2}>{profile?.full_name}</Text>
                <View style={styles.yanKimlik}>
                  {avatar}
                  <View style={styles.yanMetin}>
                    <Text style={styles.username} numberOfLines={1}>@{profile?.username}</Text>
                    {premium.isPremium ? <PremiumTag /> : null}
                    <ZodiacBadge birthDate={profile?.birth_date} align="flex-start" />
                  </View>
                </View>
                {profile?.bio ? <Text style={styles.ferahBio}>{profile.bio}</Text> : null}
                <View style={styles.ikiDugme}>
              <Pressable
                testID="profil-duzenle"
                onPress={startEdit}
                accessibilityRole="button"
                style={({ pressed }) => [styles.griDugme, pressed && { backgroundColor: Brand.surfaceRaised }]}>
                <Text style={styles.griDugmeYazi}>Profili düzenle</Text>
              </Pressable>
              <Pressable
                testID="profil-paylas"
                onPress={() => {
                  if (selfId) void Share.share({ message: profilBaglantisi(selfId) }).catch(() => {});
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.griDugme, pressed && { backgroundColor: Brand.surfaceRaised }]}>
                <Text style={styles.griDugmeYazi}>Paylaş</Text>
              </Pressable>
            </View>
                <Pressable onPress={() => router.push('/sosyal-puan')} style={[styles.sariKart, { marginTop: Bosluk.b24 }]}>
                  <Text style={styles.sariEtiket}>SOSYAL PUAN</Text>
                  <Text style={styles.sariPuan}>{stats.score}</Text>
                  <Text style={styles.sariKullanici}>
                    {stats.kept + stats.broke ? `Gelme oranı %${Math.round(stats.keepRate * 100)}` : 'Henüz kapanmış etkinlik yok'}
                  </Text>
                  <View style={styles.sayac}>
                    <SayiKutu n={myCounts.followers} ad="takipçi" />
                    <SayiKutu n={myCounts.following} ad="takip" />
                    <SayiKutu n={stats.organized + stats.kept} ad="etkinlik" />
                  </View>
                </Pressable>
              </>
            ) : (
              <>
            {/* Tasarım 21 (Kapı, Fambo 18 Ara): sade kimlik, iki gri buton, küçük puan kartı, rozetler, özet listesi. */}
                <View style={styles.hero} testID="profil-kimlik">
                  {avatar}
                  <View style={styles.heroText}>
                    <Text style={styles.name} numberOfLines={2} maxFontSizeMultiplier={1.15}>
                      {profile?.full_name}
                    </Text>
                    <View style={styles.userRow}>
                      <Text style={styles.username} numberOfLines={1}>
                        @{profile?.username}
                      </Text>
                      {premium.isPremium ? (
                        <Pressable onPress={() => router.push('/premium')} accessibilityRole="button" testID="profil-premium" hitSlop={12}>
                          <PremiumTag />
                        </Pressable>
                      ) : (
                        <Pressable onPress={() => router.push('/premium')} accessibilityRole="link" testID="profil-premium-kesfet" hitSlop={10}>
                          <Text style={styles.premiumLink}>Premium ›</Text>
                        </Pressable>
                      )}
                    </View>
                    {/* Burç: adın ve kullanıcı adının hemen altında */}
                    <ZodiacBadge birthDate={profile?.birth_date} align="flex-start" />
                  </View>
                </View>
                {profile?.bio ? (
                  <Text style={styles.bio} testID="profil-bio-metin">
                    {profile.bio}
                  </Text>
                ) : null}

                <View style={styles.ikiDugme}>
                  <Pressable
                    testID="profil-duzenle"
                    onPress={startEdit}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.griDugme, pressed && { backgroundColor: Brand.surfaceRaised }]}>
                    <Text style={styles.griDugmeYazi}>Profili düzenle</Text>
                  </Pressable>
                  <Pressable
                    testID="profil-paylas"
                    onPress={() => {
                      if (selfId) void Share.share({ message: profilBaglantisi(selfId) }).catch(() => {});
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.griDugme, pressed && { backgroundColor: Brand.surfaceRaised }]}>
                    <Text style={styles.griDugmeYazi}>Paylaş</Text>
                  </Pressable>
                </View>

                <View style={styles.counts} testID="takip-sayilari">
                  <Count n={myCounts.followers} label="takipçi" />
                  <View style={styles.countLine} />
                  <Count n={myCounts.following} label="takip" />
                  {myStats ? (
                    <>
                      <View style={styles.countLine} />
                      <Count n={stats.organized + stats.kept} label="etkinlik" />
                    </>
                  ) : null}
                </View>

                {myStatsError ? <LoadError message={myStatsError} onRetry={refreshStats} testID="profil-puan-hata" /> : null}

                <Bolum title="SOSYAL PUAN" link="Ayrıntı ›" onPress={() => router.push('/sosyal-puan')} testID="profil-puan-ayrinti" />
                <PuanKarti stats={myStats ? stats : null} />

              </>
            )}

            {V ? (
              <KisaOzet stats={stats} siradaki={myStats?.nextBadge ?? null} kazanilan={myStats?.badges.length ?? 0} ozet={ozet} gecmisSayi={personHistory(selfId, events, now).length} yaklasan={events.filter((e) => new Date(e.startsAt).getTime() > now && (e.ownerId === selfId || e.attendees[selfId]?.rsvp === 'going')).sort((x, y) => x.startsAt.localeCompare(y.startsAt))[0] ?? null} />
            ) : (
              <>
              <Bolum title="ROZETLER" onPress={() => router.push('/sosyal-puan')} testID="profil-rozetler-baslik" />
              {myStats ? <BadgeRow earned={myStats.badges} testID="profil-rozetler" /> : <Text style={styles.muted}>Yükleniyor…</Text>}
  
              <Bolum title={`${ozet.yil} ÖZETİN`} onPress={() => router.push('/sosyal-puan')} testID="profil-ozet-baslik" />
              <OzetListesi ozet={ozet} yukleniyor={eventsStatus === 'loading'} />
  
              {/* Geçmiş: son 8, ana sayfa dilinde kartlar; tümü kişi sayfasında */}
              <Bolum title="GEÇMİŞ" link={recent.length ? 'Tümü ›' : undefined} onPress={() => openPerson(selfId)} testID="profil-gecmis-tumu" />
              {!recent.length ? <Text style={styles.muted}>Henüz etkinlik yok.</Text> : null}
              <GecmisKartlari items={recent} onOpen={(id) => router.push({ pathname: '/etkinlik/[id]', params: { id } })} />
  
              {/* Gizlilik özeti: değişiklik Ayarlar'da */}
              <Pressable
                testID="profil-gizlilik-ozet"
                onPress={() => router.push('/ayarlar')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.card, styles.privacyRow, pressed && { opacity: 0.8 }]}>
                <ProfilIkon ad={myPrivacy === 'public' ? 'goz' : 'kilit'} size={18} />
                <Text style={styles.privacyText}>
                  Profilin: <Text style={{ color: Brand.yellow, fontFamily: BrandFonts.bodySemiBold }}>{PRIVACY_SUMMARY[myPrivacy]}</Text>
                </Text>
                <Text style={styles.muted}>Değiştir ›</Text>
              </Pressable>
  
              </>
            )}
            <View style={{ marginTop: Bosluk.b12 }}>
              <ErrorText>{error}</ErrorText>
              <InfoText>{info}</InfoText>
            </View>
          </>
        )}
      </ScrollView>
    </KlavyeGuvenliAlan>
  );
}

/** Seçenek 315-317: uzun liste yerine ilk ekranda hedef, sıradaki buluşma ve iki kısa satır. */
function KisaOzet({ stats, siradaki, kazanilan, ozet, gecmisSayi, yaklasan }: { stats: PersonStats; siradaki: BadgeRule | null; kazanilan: number; ozet: YilOzeti; gecmisSayi: number; yaklasan: KimGeliyoEvent | null }) {
  const puanKalan = siradaki ? Math.max(0, siradaki.minScore - stats.score) : 0;
  const gelKalan = siradaki ? Math.max(0, siradaki.minKept - stats.kept) : 0;
  const oran = siradaki && siradaki.minScore ? Math.min(1, stats.score / siradaki.minScore) : 1;
  const gun = yaklasan ? Math.max(0, Math.ceil((new Date(yaklasan.startsAt).getTime() - Date.now()) / 86_400_000)) : 0;
  return (
    <View style={{ marginTop: Bosluk.b24 }}>
      {siradaki ? (
        <Pressable onPress={() => router.push('/sosyal-puan')} style={[styles.card, styles.hedefKart]} testID="profil-hedef">
          <View style={styles.hedefUst}>
            <Text style={styles.hedefEtiket}>SIRADAKİ ROZET · {kazanilan}/4</Text>
            <Text style={styles.hedefPuan}>{stats.score} puan</Text>
          </View>
          <Text style={styles.hedefAd} numberOfLines={1}>{siradaki.name}</Text>
          <View style={styles.puanBar}>
            <View style={[styles.puanBarDolu, { width: `${Math.round(oran * 100)}%` }]} />
          </View>
          <Text style={styles.hedefAlt} numberOfLines={1}>
            {[puanKalan ? `${puanKalan} puan` : '', gelKalan ? `${gelKalan} buluşma` : ''].filter(Boolean).join(' · ')} kaldı
          </Text>
        </Pressable>
      ) : null}
      {yaklasan ? (
        <SatirKarti
          testID="profil-yaklasan"
          sol={<SatirIkonu><ReasonBadge reason={yaklasan.reason} size={28} /></SatirIkonu>}
          baslik={yaklasan.title}
          alt={gun === 0 ? 'Bugün · geliyorsun' : `${gun} gün kaldı · geliyorsun`}
          onPress={() => router.push({ pathname: '/etkinlik/[id]', params: { id: yaklasan.id } })}
        />
      ) : null}
      <SatirKarti
        testID="profil-ozet-satir"
        sol={<SatirIkonu><Icon name="calendar-days" size={22} /></SatirIkonu>}
        baslik={`${ozet.yil} özetin`}
        alt={`${ozet.katildigin} buluşma${ozet.enCokBulustugun ? ` · en çok ${ozet.enCokBulustugun.kisi.full_name.split(' ')[0]}` : ''}`}
        onPress={() => router.push('/sosyal-puan')}
      />
      <SatirKarti
        testID="profil-gecmis-satir"
        sol={<SatirIkonu><Icon name="house" size={22} /></SatirIkonu>}
        baslik="Geçmiş"
        alt={`${gecmisSayi} etkinlik`}
        onPress={() => router.push('/sosyal-puan')}
      />
    </View>
  );
}

function SayiKutu({ n, ad, sari, koyu }: { n: number; ad: string; sari?: boolean; koyu?: boolean }) {
  return (
    <View style={[styles.sayiKutu, koyu && styles.sayiKutuKoyu]}>
      <Text style={[styles.sayiN, sari && { color: Brand.yellow }]} numberOfLines={1}>{n}</Text>
      <Text style={styles.sayiAd} numberOfLines={1}>{ad}</Text>
    </View>
  );
}

function Count({ n, label }: { n: number; label: string }) {
  return (
    <Text style={styles.count} numberOfLines={1} accessibilityLabel={`${n} ${label}`}>
      <Text style={styles.countN}>{n}</Text> {label}
    </Text>
  );
}

/** Kahramanın arkasındaki iki yumuşak ışık (sarı solda, pembe sağda); dokunmaları geçirir. */
function Bolum({ title, link, onPress, testID }: { title: string; link?: string; onPress: () => void; testID: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} numberOfLines={1} maxFontSizeMultiplier={1.15} accessibilityRole="header">
        {title}
      </Text>
      {link ? (
        <Pressable testID={testID} onPress={onPress} hitSlop={10} accessibilityRole="button">
          <Text style={styles.link}>{link}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Yıl özeti: katıldığın, sosyal puan halkası, en çok buluştuğun kişi, en sevdiğin tür (2x2). */
function PuanKarti({ stats }: { stats: PersonStats | null }) {
  const promised = stats ? stats.kept + stats.broke : 0;
  const rate = stats ? Math.round(stats.keepRate * 100) : 0;
  return (
    <Pressable
      testID="profil-puan-kutusu"
      onPress={() => router.push('/sosyal-puan')}
      accessibilityRole="button"
      accessibilityLabel={stats ? `Sosyal puan ${stats.score}${promised ? `, gelme oranı yüzde ${rate}` : ''}` : 'Sosyal puan'}
      style={({ pressed }) => [styles.card, styles.puanKart, pressed && { opacity: 0.85 }]}>
      {stats ? (
        <>
          <View style={styles.puanSatir}>
            {/* Küçük puan barı (Fambo, 18 Ara): puan yalnız profilde. */}
            <Text testID="profil-puan" style={styles.puanN} maxFontSizeMultiplier={1.1} numberOfLines={1}>
              {stats.score}
            </Text>
            <Text style={styles.rateText} numberOfLines={1}>
              {promised ? `Gelme oranı %${rate}` : 'Henüz kapanmış etkinlik yok'}
            </Text>
          </View>
          <View style={styles.puanBar}>
            <View style={[styles.puanBarDolu, { width: `${Math.round((promised ? stats.keepRate : 0) * 100)}%` }]} />
          </View>
        </>
      ) : (
        <Text style={styles.muted}>Yükleniyor…</Text>
      )}
    </Pressable>
  );
}

function OzetSatir({ ikon, label, deger, testID, onPress }: { ikon: ReactNode; label: string; deger: string; testID: string; onPress?: () => void }) {
  return (
    <Pressable testID={testID} disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} style={styles.ozetSatir}>
      <View style={styles.ozetIkon}>{ikon}</View>
      <Text style={styles.ozetLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.ozetDeger} numberOfLines={1}>
        {deger}
      </Text>
    </Pressable>
  );
}

function OzetListesi({ ozet, yukleniyor }: { ozet: YilOzeti; yukleniyor: boolean }) {
  const kisi = ozet.enCokBulustugun;
  const tur = ozet.enSevdiginTur;
  const bos = yukleniyor ? '…' : '–';
  return (
    <View style={[styles.card, styles.ozetKart]} testID="profil-yil-ozeti">
      <OzetSatir testID="profil-ozet-katildigin" ikon={<Icon name="calendar-days" size={18} />} label="Katıldığın" deger={String(ozet.katildigin)} />
      <View style={styles.ozetCizgi} />
      <OzetSatir testID="profil-ozet-duzenledigin" ikon={<Icon name="house" size={18} />} label="Düzenlediğin" deger={String(ozet.duzenledigin)} />
      <View style={styles.ozetCizgi} />
      <OzetSatir
        testID="profil-ozet-kisi"
        ikon={kisi ? <UyeAvatar person={kisi.kisi} size={26} /> : <Icon name="users-round" size={18} />}
        label="En çok buluştuğun"
        deger={kisi ? kisi.kisi.full_name.split(' ')[0] || kisi.kisi.full_name : bos}
        onPress={kisi ? () => openPerson(kisi.kisi.id) : undefined}
      />
      <View style={styles.ozetCizgi} />
      <OzetSatir
        testID="profil-ozet-tur"
        ikon={tur ? <ReasonBadge reason={tur.reason} size={26} /> : <Icon name="sparkles" size={18} />}
        label="En sevdiğin tür"
        deger={tur ? (findReason(tur.reason)?.label ?? tur.reason) : bos}
      />
    </View>
  );
}

/** Tasarım 30 renkleri: pembe ışık ve halka, kutu yazıları. */
const PEMBE = Brand.pink;
const PEMBE_YAZI = Brand.pinkText;
const HALKA = 96;

const styles = StyleSheet.create({
  hedefKart: { padding: Bosluk.b16, gap: Bosluk.b8, marginTop: 0 },
  hedefUst: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  hedefEtiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1, color: Brand.textMuted },
  hedefPuan: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.yellow },
  hedefAd: { fontFamily: BrandFonts.display, fontSize: Yazi.altBaslik, lineHeight: YaziSatir.altBaslik, color: Brand.text },
  hedefAlt: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textMuted },
  sariKart: { backgroundColor: Brand.yellow, borderRadius: Kose.k24, padding: Bosluk.b20, gap: Bosluk.b16, marginTop: Bosluk.b8 },
  siyahHalka: { borderRadius: 999, backgroundColor: Brand.black },
  sariUst: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b16 },
  sariMetin: { flex: 1, minWidth: 0, gap: Bosluk.b4 },
  sariAd: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: YaziSatir.dev, color: Brand.black },
  sariKullanici: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, lineHeight: YaziSatir.vurgu, color: Brand.black },
  sariEtiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1, color: Brand.black },
  sariPuan: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: YaziSatir.dev, color: Brand.black },
  etiketSatir: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Bosluk.b8 },
  sayac: { flexDirection: 'row', gap: Bosluk.b8 },
  sayiKutu: { flex: 1, minHeight: 72, borderRadius: Kose.k12, backgroundColor: Brand.black, alignItems: 'center', justifyContent: 'center', paddingVertical: Bosluk.b8 },
  sayiKutuKoyu: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line },
  sayiN: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: YaziSatir.baslik, color: Brand.text },
  sayiAd: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.textMuted },
  ferahBio: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.text, marginTop: Bosluk.b16 },
  ortaKimlik: { alignItems: 'center', gap: Bosluk.b12, marginTop: Bosluk.b16 },
  buyukAd: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: YaziSatir.dev, color: Brand.text, marginTop: Bosluk.b8 },
  yanKimlik: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b20, marginTop: Bosluk.b20 },
  yanMetin: { flex: 1, minWidth: 0, gap: Bosluk.b8, alignItems: 'flex-start' },
  ikiDugme: { flexDirection: 'row', gap: Bosluk.b10, marginTop: Bosluk.b16 },
  griDugme: { flex: 1, minHeight: 48, borderRadius: Kose.k12, borderWidth: 1.5, borderColor: Brand.line, alignItems: 'center', justifyContent: 'center' },
  griDugmeYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.text },
  puanKart: { padding: Bosluk.b16, gap: Bosluk.b10 },
  puanSatir: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: Bosluk.b8 },
  ozetKart: { paddingHorizontal: Bosluk.b14 },
  ozetSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, minHeight: 56 },
  ozetIkon: { width: 32, height: 32, borderRadius: Kose.k8, backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  ozetLabel: { flex: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.vurgu, color: Brand.text },
  ozetDeger: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.textMuted, maxWidth: '45%' },
  ozetCizgi: { height: 1, backgroundColor: Brand.line },
  safe: { flex: 1, backgroundColor: Brand.black },
  scroll: { flexGrow: 1, paddingHorizontal: Bosluk.b18, paddingTop: Bosluk.b4, paddingBottom: Bosluk.b32 },
  iconBtn: { width: TOUCH_MIN, height: TOUCH_MIN, borderRadius: Kose.k12, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: Kose.k20, overflow: 'hidden', marginTop: Bosluk.b14 },
  glow: { position: 'absolute', top: -40, left: -18, pointerEvents: 'none' },
  // Kahraman: halkalı fotoğraf, ad / @kullanıcı adı / burç, sağ üstte kalem.
  hero: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14, marginTop: Bosluk.b6 },
  heroText: { flex: 1, minWidth: 0 },
  avatarWrap: { width: HALKA, height: HALKA },
  avatar: { position: 'absolute', top: 8, left: 8, width: HALKA - 16, height: HALKA - 16, borderRadius: (HALKA - 16) / 2 },
  avatarEmpty: { backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, color: Brand.black },
  camera: {
    position: 'absolute',
    right: 2,
    bottom: 4,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Brand.yellow,
    borderWidth: 2,
    borderColor: Brand.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: {
    alignSelf: 'flex-start',
    width: 44,
    height: 44,
    borderRadius: Kose.k20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: YaziSatir.dev, letterSpacing: 0.4, color: Brand.text },
  userRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Bosluk.b8, rowGap: Bosluk.b4 },
  username: { flexShrink: 1, fontSize: Yazi.govde, color: Brand.yellow, fontFamily: BrandFonts.bodySemiBold },
  bio: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, lineHeight: YaziSatir.govde, color: Brand.text, marginTop: Bosluk.b14 },
  // Sayılar şeridi: üç eşit bölme, aralarında ince çizgi.
  counts: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    marginTop: Bosluk.b14,
    paddingHorizontal: Bosluk.b8,
    borderRadius: Kose.k20,
    borderWidth: 1,
    borderColor: Brand.line,
    backgroundColor: Brand.surface,
  },
  countLine: { width: 1, height: 20, backgroundColor: Brand.line },
  count: { flex: 1, textAlign: 'center', fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, paddingHorizontal: Bosluk.b4 },
  countN: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.vurgu, color: Brand.text },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Bosluk.b10, marginTop: Bosluk.b24, marginBottom: Bosluk.b10 },
  sectionTitle: { flexShrink: 1, fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 0.8, color: Brand.textMuted },
  // Yıl özeti kutuları (2x2).
  grid: { gap: Bosluk.b10 },
  gridRow: { flexDirection: 'row', gap: Bosluk.b10 },
  tile: { flex: 1, minHeight: 116, borderRadius: Kose.k20, borderWidth: 1, padding: Bosluk.b14, paddingTop: 13, overflow: 'hidden' },
  tileSmall: { minHeight: 86 },
  tileYellow: { borderColor: Brand.goldDeep, boxShadow: `0 4px 14px ${Brand.yellowA35}` },
  tilePlain: { borderColor: Brand.line, backgroundColor: Brand.surface },
  tileCenter: { alignItems: 'center' },
  tilePink: { borderColor: Brand.pinkLine, backgroundColor: Brand.pinkSurface },
  tileGreen: { borderColor: Brand.greenLine, backgroundColor: Brand.greenSurface },
  tileKicker: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1.4 },
  kickerSmall: { fontSize: Yazi.kucuk, letterSpacing: 1 },
  tileEmpty: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, lineHeight: YaziSatir.kucuk, color: Brand.textMuted, marginTop: Bosluk.b10 },
  bigRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Bosluk.b8 },
  bigN: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: YaziSatir.dev, color: Brand.black },
  bigLabel: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.govde, color: Brand.goldInk, marginBottom: Bosluk.b10 },
  pill: { alignSelf: 'flex-start', marginTop: 'auto', paddingHorizontal: Bosluk.b12, minHeight: 24, justifyContent: 'center', borderRadius: Kose.k12, backgroundColor: Brand.black },
  pillText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.yellow },
  puanN: { alignSelf: 'flex-start', fontFamily: BrandFonts.display, fontSize: Yazi.baslik, color: Brand.yellow, marginTop: Bosluk.b6 },
  puanBar: { alignSelf: 'stretch', height: 8, borderRadius: Kose.k4, backgroundColor: Brand.surfaceRaised, overflow: 'hidden', marginTop: Bosluk.b8 },
  puanBarDolu: { height: '100%', borderRadius: Kose.k4, backgroundColor: Brand.yellow },
  premiumLink: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.yellow },
  rateText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.success, marginTop: Bosluk.b4 },
  tileBody: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, marginTop: Bosluk.b10 },
  personRing: { borderWidth: 2, borderColor: PEMBE_YAZI, borderRadius: Kose.k20, padding: 1 },
  tileName: { fontFamily: BrandFonts.headingBold, fontSize: Yazi.vurgu, lineHeight: YaziSatir.vurgu, color: Brand.text },
  tileSub: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: Bosluk.b2 },
  muted: { fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.textMuted, marginTop: Bosluk.b2 },
  link: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.yellow },
  privacyRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, paddingHorizontal: Bosluk.b16, minHeight: TOUCH_MIN + 4, marginTop: Bosluk.b20 },
  privacyText: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.govde, color: Brand.text },
  form: { gap: Bosluk.b16, marginTop: Bosluk.b20 },
  bioInput: { minHeight: 96, textAlignVertical: 'top' },
  actions: { marginTop: 'auto', gap: Bosluk.b12, paddingTop: Bosluk.b24 },
});
