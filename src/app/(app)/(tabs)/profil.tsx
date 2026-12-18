import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { BirthDateField } from '@/components/burc/birth-date-picker';
import { ZodiacBadge } from '@/components/burc/zodiac-badge';
import { AppHeader } from '@/components/drawer/brand-ui';
import { useAltMenuBoslugu } from '@/components/kimgeliyo/yuzen-menu';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { BadgeIcon } from '@/components/kimgeliyo/badge-icon';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { Icon } from '@/components/kimgeliyo/icon';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { OlcekliAlan } from '@/components/kimgeliyo/olcekli-alan';
import { openPerson } from '@/components/kimgeliyo/person';
import { KlavyeGuvenliAlan } from '@/components/klavye-alani';
import { ProfilIkon } from '@/components/profil/profil-ikon';
import { GecmisKartlari } from '@/components/profil/zaman-cizelgesi';

import { ErrorText, Field, InfoText, PrimaryButton } from '@/components/auth-ui';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { olcekli } from '@/lib/arayuz-olcegi';
import { useKlavyeKaydirma } from '@/hooks/use-klavye';
import { useNow } from '@/hooks/use-now';
import { personHistory } from '@/lib/activity';
import { profilBaglantisi } from '@/lib/paylasim-baglantisi';
import { useAuth } from '@/lib/auth';
import { pickAvatar, prepareAvatar } from '@/lib/avatar';
import type { PersonStats, StatsView } from '@/lib/badges';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { BIO_MAX, isValidUsername, normalizeBio, normalizeUsername, USERNAME_RULE_MESSAGE } from '@/lib/validation';
import { Yazi } from '@/constants/yazi';
import { Bosluk, Kose } from '@/constants/olcu';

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
  const { myCounts } = useFollow();
  const { events, selfId: rawSelfId, myStats, myStatsError, refreshStats, premium } = useKimGeliyo();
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
  const history = personHistory(selfId, events, now);

  const avatar = (
    <Pressable
      testID="profil-foto"
      onPress={onChangePhoto}
      disabled={photoLoading}
      accessibilityRole="button"
      accessibilityLabel="Fotoğrafı değiştir"
      style={styles.avatarWrap}>
      {/* Premium halkası: sarı 2 dp; ücretsizde sade gri halka. */}
      <Svg style={StyleSheet.absoluteFill} width={HALKA} height={HALKA}>
        <Circle cx={HALKA / 2} cy={HALKA / 2} r={HALKA / 2 - 1.5} stroke={premium.isPremium ? Brand.yellow : Brand.line} strokeWidth={premium.isPremium ? 2.5 : 1.5} fill="none" />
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

  const share = (
    <Pressable
      testID="profil-paylas"
      onPress={() => {
        if (selfId) void Share.share({ message: profilBaglantisi(selfId) }).catch(() => {});
      }}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel="Profili paylaş"
      style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: Brand.surfaceRaised }]}>
      <Icon name="link" size={22} color={Brand.text} />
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
      <AppHeader back={false} right={<>{share}{gear}<ZilDugmesi /></>} />
      {editing ? (
        <ScrollView
          ref={kaydirmaRef}
          onScroll={onScroll}
          scrollEventThrottle={scrollEventThrottle}
          contentContainerStyle={[styles.scroll, altMenu ? { paddingBottom: altMenu + 24 } : null]}
          keyboardShouldPersistTaps="handled">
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
        </ScrollView>
      ) : (
        // Yerel ölçek: tasarımdaki boy, ekranı doldurur, kaydırma yok (genel küçültme diğer ekranlarda aynı).
        <OlcekliAlan
          icerikStili={olcekli({ paddingHorizontal: Bosluk.b24, paddingTop: Bosluk.b4 })}
          alt={<SiteYazisi />}
          altStili={olcekli({ paddingHorizontal: Bosluk.b24 })}
          altBosluk={altMenu ? altMenu + 12 : 16}>
          <>
            {/* Tasarım yeni-1 / 9: kimlik, hakkında, sayılar, sosyal puan (odak), son geçmiş, Profili düzenle. */}
            <View style={styles.hero} testID="profil-kimlik">
              {avatar}
              <View style={styles.heroText}>
                <Text style={styles.name} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                  {profile?.full_name}
                </Text>
                <Text style={styles.username} numberOfLines={1}>
                  @{profile?.username}
                </Text>
                <View style={styles.cipler}>
                  {premium.isPremium ? (
                    <Pressable onPress={() => router.push('/premium')} accessibilityRole="button" testID="profil-premium" hitSlop={8} style={styles.premiumCip}>
                      <Text style={styles.premiumCipYazi}>Premium</Text>
                    </Pressable>
                  ) : (
                    <Pressable onPress={() => router.push('/premium')} accessibilityRole="link" testID="profil-premium-kesfet" hitSlop={8}>
                      <Text style={styles.premiumLink}>Premium ›</Text>
                    </Pressable>
                  )}
                  <ZodiacBadge birthDate={profile?.birth_date} align="flex-start" />
                </View>
              </View>
            </View>
            {profile?.bio ? (
              <Text style={styles.bio} testID="profil-bio-metin" numberOfLines={2}>
                {profile.bio}
              </Text>
            ) : null}

            <View style={styles.counts} testID="takip-sayilari">
              <Count n={myStats ? stats.organized + stats.kept : null} label="etkinlik" />
              <View style={styles.countLine} />
              <Count n={myCounts.followers} label="takipçi" />
              <View style={styles.countLine} />
              <Count n={myCounts.following} label="takip" />
            </View>

            {myStatsError ? <LoadError message={myStatsError} onRetry={refreshStats} testID="profil-puan-hata" /> : null}

            <PuanKarti view={myStats ?? null} />

            {/* Geçmiş: son 1; tümü kişi sayfasında */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle} accessibilityRole="header">
                Geçmiş
              </Text>
              {history.length ? (
                <Pressable testID="profil-gecmis-tumu" onPress={() => openPerson(selfId)} hitSlop={12} accessibilityRole="button">
                  <Text style={styles.link}>Tümü ({history.length})</Text>
                </Pressable>
              ) : null}
            </View>
            {!history.length ? <Text style={styles.muted}>Henüz etkinlik yok.</Text> : null}
            <GecmisKartlari items={history.slice(0, 1)} onOpen={(id) => router.push({ pathname: '/etkinlik/[id]', params: { id } })} />

            <Pressable
              testID="profil-duzenle"
              onPress={startEdit}
              accessibilityRole="button"
              style={({ pressed }) => [styles.griDugme, pressed && { backgroundColor: Brand.surfaceRaised }]}>
              <Icon name="notebook-pen" size={20} color={Brand.text} />
              <Text style={styles.griDugmeYazi}>Profili düzenle</Text>
            </Pressable>

            <View style={{ marginTop: Bosluk.b4 }}>
              <ErrorText>{error}</ErrorText>
              <InfoText>{info}</InfoText>
            </View>
          </>
        </OlcekliAlan>
      )}
    </KlavyeGuvenliAlan>
  );
}

function Count({ n, label }: { n: number | null; label: string }) {
  return (
    <View style={styles.count} accessible accessibilityLabel={`${n ?? '-'} ${label}`}>
      <Text style={styles.countN} numberOfLines={1}>
        {n ?? '–'}
      </Text>
      <Text style={styles.countLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Sosyal puan odak kartı: puan, gelme oranı çubuğu, kazanılan rozetler ve sıradaki rozet. */
function PuanKarti({ view }: { view: StatsView | null }) {
  const stats = view?.stats ?? null;
  const promised = stats ? stats.kept + stats.broke : 0;
  const rate = stats ? Math.round(stats.keepRate * 100) : 0;
  return (
    <Pressable
      testID="profil-puan-kutusu"
      onPress={() => router.push('/sosyal-puan')}
      accessibilityRole="button"
      accessibilityLabel={stats ? `Sosyal puan ${stats.score}${promised ? `, gelme oranı yüzde ${rate}` : ''}` : 'Sosyal puan'}
      style={({ pressed }) => [styles.puanKart, pressed && { opacity: 0.85 }]}>
      <View style={styles.puanSerit} />
      <View style={styles.puanUst}>
        <Text style={styles.puanEtiket}>SOSYAL PUAN</Text>
        <Text testID="profil-puan-ayrinti" style={styles.detay}>
          Detay ›
        </Text>
      </View>
      {stats ? (
        <>
          <View style={styles.puanSatir}>
            <Text testID="profil-puan" style={styles.puanN} maxFontSizeMultiplier={1.1} numberOfLines={1}>
              {stats.score}
            </Text>
            <Text style={styles.rateText} numberOfLines={1}>
              {promised ? `Gelme oranı %${rate}` : 'Henüz kapanmış etkinlik yok'}
            </Text>
          </View>
          <View style={styles.puanBar}>
            <View style={[styles.puanBarDolu, { width: `${promised ? rate : 0}%` }]} />
          </View>
          <View style={styles.rozetSatir} testID="profil-rozetler">
            {view?.badges.slice(0, 3).map((b) => (
              <BadgeIcon key={b.key} badgeKey={b.key} earned size={32} />
            ))}
            <Text style={styles.rozetYazi} numberOfLines={1}>
              {view?.nextBadge ? `Sonraki rozet: ${view.nextBadge.name}` : view?.badges.length ? 'Bütün rozetler senin' : 'İlk rozetin yolda'}
            </Text>
          </View>
        </>
      ) : (
        <Text style={styles.muted}>Yükleniyor…</Text>
      )}
    </Pressable>
  );
}

/** Premium halkası (sarı 2 dp, tasarım yeni-1). */
const HALKA = 80;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Brand.black },
  scroll: { flexGrow: 1, paddingHorizontal: Bosluk.b24, paddingTop: Bosluk.b4, paddingBottom: Bosluk.b12 },
  iconBtn: { width: TOUCH_MIN, height: TOUCH_MIN, borderRadius: Kose.k12, alignItems: 'center', justifyContent: 'center' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b16, marginTop: Bosluk.b8 },
  heroText: { flex: 1, minWidth: 0, marginLeft: Bosluk.b4 },
  avatarWrap: { width: HALKA, height: HALKA },
  avatar: { position: 'absolute', top: 6, left: 6, width: HALKA - 12, height: HALKA - 12, borderRadius: (HALKA - 12) / 2 },
  avatarEmpty: { backgroundColor: Brand.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.baslik, color: Brand.text },
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Brand.yellow,
    borderWidth: 2,
    borderColor: Brand.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum + 1, color: Brand.text },
  username: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, color: Brand.textMuted, marginTop: Bosluk.b2 },
  cipler: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Bosluk.b8, marginTop: Bosluk.b8 },
  premiumCip: { minHeight: 28, paddingHorizontal: Bosluk.b12, borderRadius: Kose.tam, backgroundColor: Brand.yellowSoft, justifyContent: 'center' },
  premiumCipYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk + 1, color: Brand.yellow },
  premiumLink: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk + 1, color: Brand.yellow },
  bio: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, lineHeight: 21, color: Brand.textMuted, marginTop: Bosluk.b14 },
  counts: { flexDirection: 'row', alignItems: 'center', marginTop: Bosluk.b16, paddingVertical: Bosluk.b10, borderRadius: Kose.k20, backgroundColor: Brand.surface },
  countLine: { width: 1, height: 36, backgroundColor: Brand.line },
  count: { flex: 1, alignItems: 'center' },
  countN: { fontFamily: BrandFonts.display, fontSize: Yazi.sayfa, color: Brand.text },
  countLabel: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, color: Brand.textMuted },
  puanKart: { marginTop: Bosluk.b16, padding: Bosluk.b16, paddingLeft: Bosluk.b20, borderRadius: Kose.k20, backgroundColor: Brand.surfaceRaised, overflow: 'hidden', gap: Bosluk.b8 },
  puanSerit: { position: 'absolute', left: 0, top: 16, bottom: 16, width: 4, borderRadius: Kose.k4, backgroundColor: Brand.yellow },
  puanUst: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  puanEtiket: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1.2, color: Brand.textMuted },
  detay: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.textMuted },
  puanSatir: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: Bosluk.b8 },
  puanN: { fontFamily: BrandFonts.display, fontSize: Yazi.dev, lineHeight: 46, color: Brand.text },
  rateText: { flexShrink: 1, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text, marginBottom: Bosluk.b6 },
  puanBar: { height: 6, borderRadius: Kose.k4, backgroundColor: Brand.line, overflow: 'hidden' },
  puanBarDolu: { height: '100%', borderRadius: Kose.k4, backgroundColor: Brand.yellow },
  rozetSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, marginTop: Bosluk.b4 },
  rozetYazi: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.kucuk + 1, color: Brand.textMuted, marginLeft: Bosluk.b4 },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Bosluk.b10, marginTop: Bosluk.b16, marginBottom: Bosluk.b8 },
  sectionTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.bolum - 1, color: Brand.text },
  griDugme: {
    flexDirection: 'row',
    gap: Bosluk.b10,
    minHeight: TOUCH_MIN,
    marginTop: Bosluk.b16,
    borderRadius: Kose.k16,
    borderWidth: 1.5,
    borderColor: Brand.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  griDugmeYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, color: Brand.text },
  muted: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: Bosluk.b2 },
  link: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin + 1, color: Brand.yellow },
  form: { gap: Bosluk.b16, marginTop: Bosluk.b20 },
  bioInput: { minHeight: 96, textAlignVertical: 'top' },
  actions: { marginTop: 'auto', gap: Bosluk.b12, paddingTop: Bosluk.b24 },
});
