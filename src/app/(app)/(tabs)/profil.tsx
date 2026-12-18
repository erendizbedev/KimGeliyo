import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { BirthDateField } from '@/components/burc/birth-date-picker';
import { ZodiacBadge } from '@/components/burc/zodiac-badge';
import { AppHeader } from '@/components/drawer/brand-ui';
import { useAltMenuBoslugu } from '@/components/kimgeliyo/yuzen-menu';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { BadgeRow } from '@/components/kimgeliyo/badge-row';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { ReasonBadge } from '@/components/kimgeliyo/icon';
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
import { Yazi } from '@/constants/yazi';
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
  const { duzenle } = useLocalSearchParams<{ duzenle?: string }>();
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
            {/* Kahramanın arkasında yumuşak sarı / pembe parıltı */}
            <Parilti />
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
              <Pressable
                testID="profil-duzenle"
                onPress={startEdit}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Profili düzenle"
                style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.7 }]}>
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={Brand.yellow} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M12 20h9" />
                  <Path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </Svg>
              </Pressable>
            </View>
            {profile?.bio ? (
              <Text style={styles.bio} testID="profil-bio-metin">
                {profile.bio}
              </Text>
            ) : null}
            {/* Rozetler: hakkında yazısının hemen altında */}
            {myStats ? <BadgeRow earned={myStats.badges} testID="profil-rozetler" /> : null}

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

            <Bolum
              title={`${ozet.yil} ÖZETİN`}
              link="Puan ayrıntısı ›"
              onPress={() => router.push('/sosyal-puan')}
              testID="profil-puan-ayrinti"
            />
            <OzetKutulari ozet={ozet} stats={myStats ? stats : null} yukleniyor={eventsStatus === 'loading'} />

            {/* Geçmiş: son 8, ana sayfa dilinde kartlar; tümü kişi sayfasında */}
            <Bolum title="Geçmiş" link={recent.length ? 'Tümü ›' : undefined} onPress={() => openPerson(selfId)} testID="profil-gecmis-tumu" />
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

function Count({ n, label }: { n: number; label: string }) {
  return (
    <Text style={styles.count} numberOfLines={1} accessibilityLabel={`${n} ${label}`}>
      <Text style={styles.countN}>{n}</Text> {label}
    </Text>
  );
}

/** Kahramanın arkasındaki iki yumuşak ışık (sarı solda, pembe sağda); dokunmaları geçirir. */
function Parilti() {
  const { width } = useWindowDimensions();
  return (
    <View style={styles.glow}>
      <Svg width={width} height={380}>
        <Defs>
          <RadialGradient id="isikSari" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={Brand.yellow} stopOpacity={0.3} />
            <Stop offset="1" stopColor={Brand.yellow} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="isikPembe" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={PEMBE} stopOpacity={0.2} />
            <Stop offset="1" stopColor={PEMBE} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={width * 0.2} cy={150} rx={width * 0.55} ry={200} fill="url(#isikSari)" />
        <Ellipse cx={width * 0.92} cy={190} rx={width * 0.5} ry={180} fill="url(#isikPembe)" />
      </Svg>
    </View>
  );
}

/** Anton bölüm başlığı; sağda sarı bağlantı. */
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
function OzetKutulari({ ozet, stats, yukleniyor }: { ozet: YilOzeti; stats: PersonStats | null; yukleniyor: boolean }) {
  const bos = (t: string) => <Text style={styles.tileEmpty}>{yukleniyor ? 'Yükleniyor…' : t}</Text>;
  const promised = stats ? stats.kept + stats.broke : 0;
  const rate = stats ? Math.round(stats.keepRate * 100) : 0;
  const kisi = ozet.enCokBulustugun;
  const tur = ozet.enSevdiginTur;
  return (
    <View style={styles.grid} testID="profil-yil-ozeti">
      <View style={styles.gridRow}>
        <View style={[styles.tile, styles.tileYellow]} testID="profil-ozet-katildigin">
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="katildigin" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={Brand.goldLight} />
                <Stop offset="1" stopColor={Brand.goldDeep} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#katildigin)" />
          </Svg>
          <Text style={[styles.tileKicker, { color: Brand.goldInkSoft }]}>KATILDIĞIN</Text>
          {ozet.katildigin || ozet.duzenledigin ? (
            <>
              <View style={styles.bigRow}>
                <Text style={styles.bigN} maxFontSizeMultiplier={1.1}>
                  {ozet.katildigin}
                </Text>
                <Text style={styles.bigLabel}>etkinlik</Text>
              </View>
              {ozet.duzenledigin ? (
                <View style={styles.pill}>
                  <Text style={styles.pillText} numberOfLines={1}>
                    +{ozet.duzenledigin} düzenledin
                  </Text>
                </View>
              ) : null}
            </>
          ) : (
            <Text style={[styles.tileEmpty, { color: Brand.goldInk }]}>{yukleniyor ? 'Yükleniyor…' : 'Bu yıl ilk buluşmanı bekliyoruz.'}</Text>
          )}
        </View>

        <Pressable
          testID="profil-puan-kutusu"
          onPress={() => router.push('/sosyal-puan')}
          accessibilityRole="button"
          accessibilityLabel={stats ? `Sosyal puan ${stats.score}${promised ? `, gelme oranı yüzde ${rate}` : ''}` : 'Sosyal puan'}
          style={({ pressed }) => [styles.tile, styles.tilePlain, styles.tileCenter, pressed && { opacity: 0.85 }]}>
          <Text style={[styles.tileKicker, { color: Brand.yellow, alignSelf: 'flex-start' }]}>SOSYAL PUAN</Text>
          {stats ? (
            <>
              {/* Küçük puan barı (Fambo, 18 Ara): sayı + gelme oranı çubuğu. */}
              <Text testID="profil-puan" style={styles.puanN} maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit>
                {stats.score}
              </Text>
              <View style={styles.puanBar}>
                <View style={[styles.puanBarDolu, { width: `${Math.round((promised ? stats.keepRate : 0) * 100)}%` }]} />
              </View>
              <Text style={styles.rateText} numberOfLines={1}>
                {promised ? `Gelme oranı %${rate}` : 'Henüz kapanmış etkinlik yok'}
              </Text>
            </>
          ) : (
            <Text style={styles.tileEmpty}>Yükleniyor…</Text>
          )}
        </Pressable>
      </View>

      <View style={styles.gridRow}>
        <Pressable
          testID="profil-ozet-kisi"
          disabled={!kisi}
          onPress={() => kisi && openPerson(kisi.kisi.id)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.tile, styles.tileSmall, styles.tilePink, pressed && { opacity: 0.85 }]}>
          <Text style={[styles.tileKicker, styles.kickerSmall, { color: PEMBE_YAZI }]} numberOfLines={1}>
            EN ÇOK BULUŞTUĞUN
          </Text>
          {kisi ? (
            <View style={styles.tileBody}>
              <View style={styles.personRing}>
                <UyeAvatar person={kisi.kisi} size={38} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tileName} numberOfLines={1}>
                  {kisi.kisi.full_name.split(' ')[0] || kisi.kisi.full_name}
                </Text>
                <Text style={styles.tileSub} numberOfLines={1}>
                  {kisi.sayi} buluşma
                </Text>
              </View>
            </View>
          ) : (
            bos('Birlikte gittiğin ilk buluşmada burada.')
          )}
        </Pressable>

        <View style={[styles.tile, styles.tileSmall, styles.tileGreen]} testID="profil-ozet-tur">
          <Text style={[styles.tileKicker, styles.kickerSmall, { color: YESIL_YAZI }]} numberOfLines={1}>
            EN SEVDİĞİN TÜR
          </Text>
          {tur ? (
            <View style={styles.tileBody}>
              <ReasonBadge reason={tur.reason} size={42} />
              <View style={{ flex: 1 }}>
                <Text style={styles.tileName} numberOfLines={1}>
                  {findReason(tur.reason)?.label ?? tur.reason}
                </Text>
                <Text style={styles.tileSub} numberOfLines={1}>
                  {tur.sayi} kez
                </Text>
              </View>
            </View>
          ) : (
            bos('Buluştukça en sevdiğin tür çıkar.')
          )}
        </View>
      </View>
    </View>
  );
}

/** Tasarım 30 renkleri: pembe ışık ve halka, kutu yazıları. */
const PEMBE = Brand.pink;
const PEMBE_YAZI = Brand.pinkText;
const YESIL_YAZI = Brand.greenText;
const HALKA = 96;

const styles = StyleSheet.create({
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
  name: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: 46, letterSpacing: 0.4, color: Brand.text },
  userRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Bosluk.b8, rowGap: Bosluk.b4 },
  username: { flexShrink: 1, fontSize: Yazi.metin, color: Brand.yellow, fontFamily: BrandFonts.bodySemiBold },
  bio: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.text, marginTop: Bosluk.b14 },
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
  countN: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Bosluk.b10, marginTop: Bosluk.b24, marginBottom: Bosluk.b10 },
  sectionTitle: { flexShrink: 1, fontFamily: BrandFonts.display, fontSize: Yazi.sayfa, lineHeight: 28, letterSpacing: 0.6, color: Brand.text },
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
  tileKicker: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.etiket, letterSpacing: 1.4 },
  kickerSmall: { fontSize: Yazi.minik, letterSpacing: 1 },
  tileEmpty: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, lineHeight: 17, color: Brand.textMuted, marginTop: Bosluk.b10 },
  bigRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Bosluk.b8 },
  bigN: { fontFamily: BrandFonts.display, fontSize: Yazi.devSayi, lineHeight: 58, color: Brand.black },
  bigLabel: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.goldInk, marginBottom: Bosluk.b10 },
  pill: { alignSelf: 'flex-start', marginTop: 'auto', paddingHorizontal: Bosluk.b12, minHeight: 24, justifyContent: 'center', borderRadius: Kose.k12, backgroundColor: Brand.black },
  pillText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.etiket, color: Brand.yellow },
  puanN: { alignSelf: 'flex-start', fontFamily: BrandFonts.display, fontSize: Yazi.baslik, color: Brand.yellow, marginTop: Bosluk.b6 },
  puanBar: { alignSelf: 'stretch', height: 8, borderRadius: Kose.k4, backgroundColor: Brand.surfaceRaised, overflow: 'hidden', marginTop: Bosluk.b8 },
  puanBarDolu: { height: '100%', borderRadius: Kose.k4, backgroundColor: Brand.yellow },
  premiumLink: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.yellow },
  rateText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.etiket, color: Brand.success, marginTop: Bosluk.b4 },
  tileBody: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, marginTop: Bosluk.b10 },
  personRing: { borderWidth: 2, borderColor: PEMBE_YAZI, borderRadius: Kose.k20, padding: 1 },
  tileName: { fontFamily: BrandFonts.headingBold, fontSize: Yazi.kart, lineHeight: 21, color: Brand.text },
  tileSub: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.textMuted, marginTop: Bosluk.b2 },
  muted: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b2 },
  link: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kucuk, color: Brand.yellow },
  privacyRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, paddingHorizontal: Bosluk.b16, minHeight: TOUCH_MIN + 4, marginTop: Bosluk.b20 },
  privacyText: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.text },
  form: { gap: Bosluk.b16, marginTop: Bosluk.b20 },
  bioInput: { minHeight: 96, textAlignVertical: 'top' },
  actions: { marginTop: 'auto', gap: Bosluk.b12, paddingTop: Bosluk.b24 },
});
