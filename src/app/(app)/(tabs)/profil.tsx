import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { BirthDateField } from '@/components/burc/birth-date-picker';
import { ZodiacBadge } from '@/components/burc/zodiac-badge';
import { AppHeader } from '@/components/drawer/brand-ui';
import { useAltMenuBoslugu } from '@/components/kimgeliyo/yuzen-menu';
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { BadgeRow } from '@/components/kimgeliyo/badge-row';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { SegmentTabs } from '@/components/kimgeliyo/segment-tabs';
import { PremiumTag } from '@/components/kimgeliyo/premium-lock';
import { openPerson } from '@/components/kimgeliyo/person';
import { KlavyeGuvenliAlan } from '@/components/klavye-alani';
import { ProfilIkon } from '@/components/profil/profil-ikon';

import { ErrorText, Field, InfoText, PrimaryButton } from '@/components/auth-ui';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { useKlavyeKaydirma } from '@/hooks/use-klavye';
import { useNow } from '@/hooks/use-now';
import { HISTORY_LABELS, personHistory, type HistoryStatus } from '@/lib/activity';
import { useAuth } from '@/lib/auth';
import { pickAvatar, prepareAvatar } from '@/lib/avatar';
import type { PersonStats } from '@/lib/badges';
import { formatEventDate } from '@/lib/date-utils';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import type { ProfilePrivacy } from '@/lib/follow-service';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { BIO_MAX, isValidUsername, normalizeBio, normalizeUsername, USERNAME_RULE_MESSAGE } from '@/lib/validation';
import { Yazi } from '@/constants/yazi';

/** Profil ekranındaki gizlilik satırı (Ayarlar'da değişir). */
const PRIVACY_SUMMARY: Record<ProfilePrivacy, string> = {
  public: 'Herkese açık',
  followers: 'Takipçilere açık',
  private: 'Gizli',
};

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
 * Profil: vitrin (kimlik kartı ve içinde rozetler, sosyal puan, son etkinlikler). Ayarlar ⚙ ile ayrı sayfada.
 * Hepsi sunucudan: profil ve fotoğraf (/auth/me, /me/avatar), puan ve rozetler (/me/stats).
 */
export default function ProfileScreen() {
  const { session, profile, updateProfile, setAvatar, removeAvatar } = useAuth();
  // Klavye açılınca odaktaki kutu klavyenin üstüne kayar.
  const { ref: kaydirmaRef, onScroll, scrollEventThrottle } = useKlavyeKaydirma();
  const altMenu = useAltMenuBoslugu();
  const { myCounts, myPrivacy } = useFollow();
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
  // Yerleşim 3: Sosyal puan / Rozetler / Geçmiş sekmeli, biri görünür.
  const [tab, setTab] = useState<'puan' | 'rozet' | 'gecmis'>('puan');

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
  const recent = personHistory(selfId, events, now).slice(0, 3);
  const promised = stats.kept + stats.broke;
  const rate = Math.round(stats.keepRate * 100);

  const avatar = (
    <Pressable
      testID="profil-foto"
      onPress={onChangePhoto}
      disabled={photoLoading}
      accessibilityRole="button"
      accessibilityLabel="Fotoğrafı değiştir"
      style={styles.avatarWrap}>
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
      <AppHeader title="Profil" back={false} right={<><ZilDugmesi />{gear}</>} />
      <ScrollView
        ref={kaydirmaRef}
        onScroll={onScroll}
        scrollEventThrottle={scrollEventThrottle}
        contentContainerStyle={[styles.scroll, altMenu ? { paddingBottom: altMenu + 24 } : null]}
        keyboardShouldPersistTaps="handled">
        {editing ? (
          <>
            <View style={{ alignItems: 'center', gap: 6 }}>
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
            {/* Kimlik kartı: sarı geçişli kapak, fotoğraf, ad, @kullanıcı adı, burç, hakkında, rozetler, sayılar */}
            <View style={styles.card} testID="profil-kimlik">
              <Svg style={StyleSheet.absoluteFill} width="100%" height={70} preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="kapak" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0" stopColor="#242019" />
                    <Stop offset="0.6" stopColor="#493C22" />
                    <Stop offset="1" stopColor={Brand.yellow} />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="70" fill="url(#kapak)" />
              </Svg>
              <View style={styles.cardInner}>
                <View style={styles.topRow}>
                  {avatar}
                  <Pressable
                    testID="profil-duzenle"
                    onPress={startEdit}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.7 }]}>
                    <Text style={styles.editText}>Profili düzenle</Text>
                  </Pressable>
                </View>
                <Text style={styles.name} numberOfLines={2}>
                  {profile?.full_name}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.username}>@{profile?.username}</Text>
                  {premium.isPremium ? (
                    <Pressable onPress={() => router.push('/premium')} accessibilityRole="button" testID="profil-premium" hitSlop={12}>
                      <PremiumTag />
                    </Pressable>
                  ) : null}
                </View>
                <ZodiacBadge birthDate={profile?.birth_date} align="flex-start" />
                {profile?.bio ? (
                  <Text style={styles.bio} testID="profil-bio-metin">
                    {profile.bio}
                  </Text>
                ) : null}
                <View style={styles.counts} testID="takip-sayilari">
                  <Count n={myCounts.followers} label="takipçi" />
                  <Count n={myCounts.following} label="takip" />
                  {myStats ? <Count n={stats.organized + stats.kept} label="etkinlik" /> : null}
                </View>
              </View>
            </View>

            <SegmentTabs
              testID="profil-sekmeler"
              value={tab}
              onChange={setTab}
              options={[
                { key: 'puan', label: 'Sosyal puan', testID: 'profil-sekme-puan' },
                { key: 'rozet', label: 'Rozetler', testID: 'profil-sekme-rozet' },
                { key: 'gecmis', label: 'Geçmiş', testID: 'profil-sekme-gecmis' },
              ]}
            />

            {tab !== 'gecmis' && myStatsError ? <LoadError message={myStatsError} onRetry={refreshStats} testID="profil-puan-hata" /> : null}

            {/* Sosyal puan: halka gelme oranını gösterir */}
            {tab === 'puan' && myStats ? (
            <Pressable
              onPress={() => router.push('/sosyal-puan')}
              accessibilityRole="button"
              accessibilityLabel={`Sosyal puan ${stats.score}, gelme oranı yüzde ${rate}`}
              style={({ pressed }) => [styles.card, styles.scoreCard, pressed && { opacity: 0.8 }]}>
              <View>
                <Svg width={76} height={76} viewBox="0 0 76 76">
                  <Circle cx={38} cy={38} r={32} stroke={Brand.line} strokeWidth={8} fill="none" />
                  {promised ? (
                    <Circle
                      cx={38}
                      cy={38}
                      r={32}
                      stroke={Brand.yellow}
                      strokeWidth={8}
                      fill="none"
                      strokeLinecap="round"
                      strokeDasharray={`${2 * Math.PI * 32 * stats.keepRate} ${2 * Math.PI * 32}`}
                      transform="rotate(-90 38 38)"
                    />
                  ) : null}
                </Svg>
                <View style={styles.ringCenter}>
                  <Text testID="profil-puan" style={styles.ringN} maxFontSizeMultiplier={1.1}>
                    {stats.score}
                  </Text>
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>SOSYAL PUAN</Text>
                <Text style={styles.scoreTitle}>{promised ? `Gelme oranı %${rate}` : 'Henüz kapanmış etkinlik yok'}</Text>
                <Text style={styles.muted}>
                  {stats.kept} geldi · {stats.broke} gelmedi · {stats.organized} düzenledi
                </Text>
              </View>
            </Pressable>
            ) : null}

            {/* Rozetler: renkli madalyonlar */}
            {tab === 'rozet' && myStats ? <BadgeRow earned={myStats.badges} testID="profil-rozetler" /> : null}

            {/* Etkinlik geçmişi: son 3, tümü kişi sayfasında */}
            {tab === 'gecmis' ? (
            <>
            <View style={styles.h3Row}>
              <Text style={[styles.h3, { marginTop: 0 }]} accessibilityRole="header">
                Etkinlik geçmişi
              </Text>
              {recent.length ? (
                <Pressable testID="profil-gecmis-tumu" onPress={() => openPerson(selfId)} hitSlop={10} accessibilityRole="button">
                  <Text style={styles.link}>Tümü</Text>
                </Pressable>
              ) : null}
            </View>
            {!recent.length ? <Text style={styles.muted}>Henüz etkinlik yok.</Text> : null}
            <View style={styles.timeline}>
              {recent.map(({ event: e, status }) => (
                <View key={e.id} style={styles.tlItem}>
                  <View style={[styles.dot, { backgroundColor: STATUS_COLOR[status] }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tlTitle} numberOfLines={1}>
                      {e.title}
                    </Text>
                    <Text style={styles.muted} numberOfLines={1}>
                      {formatEventDate(e.startsAt)} · <Text style={{ color: STATUS_COLOR[status] }}>{HISTORY_LABELS[status]}</Text>
                    </Text>
                  </View>
                </View>
              ))}
            </View>
            </>
            ) : null}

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

            <View style={{ marginTop: 12 }}>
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
    <Text style={styles.count} accessibilityLabel={`${n} ${label}`}>
      <Text style={styles.countN}>{n}</Text> {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Brand.black },
  scroll: { flexGrow: 1, paddingHorizontal: 18, paddingTop: 4, paddingBottom: 32 },
  iconBtn: { width: TOUCH_MIN, height: TOUCH_MIN, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: 22, overflow: 'hidden', marginTop: 14 },
  cardInner: { paddingHorizontal: 16, paddingBottom: 16, paddingTop: 30, gap: 4 },
  topRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  avatarWrap: { width: 88, height: 88 },
  avatar: { width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: Brand.surface },
  avatarEmpty: { backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: BrandFonts.heading, fontSize: Yazi.sayac, color: Brand.black },
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Brand.yellow,
    borderWidth: 2,
    borderColor: Brand.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: { minHeight: 40, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5, borderColor: Brand.yellow, justifyContent: 'center', marginBottom: 4 },
  editText: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.metin, color: Brand.yellow },
  name: { fontFamily: BrandFonts.heading, fontSize: Yazi.sayfa, color: Brand.text, marginTop: 8 },
  username: { fontSize: Yazi.metin, color: Brand.yellow, fontFamily: BrandFonts.bodySemiBold, marginBottom: 4 },
  bio: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.text, marginTop: 6 },
  counts: { flexDirection: 'row', gap: 18, marginTop: 10 },
  count: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  countN: { fontFamily: BrandFonts.bodySemiBold, color: Brand.text },
  scoreCard: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  ringCenter: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ringN: { fontFamily: BrandFonts.headingBold, fontSize: Yazi.sayfa, color: Brand.text },
  kicker: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1.6, color: Brand.yellow },
  scoreTitle: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.text, marginTop: 4 },
  muted: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted, marginTop: 2 },
  h3: { fontFamily: BrandFonts.heading, fontSize: Yazi.sayfa, color: Brand.text, marginTop: 22, marginBottom: 10 },
  h3Row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginBottom: 10 },
  link: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.yellow },
  timeline: { borderLeftWidth: 2, borderLeftColor: Brand.line, marginLeft: 6, paddingLeft: 16, gap: 14 },
  tlItem: { flexDirection: 'row', gap: 10 },
  dot: { position: 'absolute', left: -23, top: 4, width: 12, height: 12, borderRadius: 6 },
  tlTitle: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.text },
  privacyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, minHeight: TOUCH_MIN + 4, marginTop: 14 },
  privacyText: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.text },
  form: { gap: 16, marginTop: 20 },
  bioInput: { minHeight: 96, textAlignVertical: 'top' },
  actions: { marginTop: 'auto', gap: 12, paddingTop: 24 },
});
