import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { ErrorText, Field, InfoText } from '@/components/auth-ui';
import { BirthDateField } from '@/components/burc/birth-date-picker';
import { ZodiacBadge } from '@/components/burc/zodiac-badge';
import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { openPerson } from '@/components/kimgeliyo/person';
import { FavoriSecici, KonumRozeti, SevdigiEtkinlikler } from '@/components/profil/profil-ekleri';
import { ProfilIkon } from '@/components/profil/profil-ikon';
import { DugmeIkonu, GecmisAkisi, ProfilBolum, ProfilKahraman, RozetSirasi, SayiKarti } from '@/components/profil/sevdigim-profil';
import { CizgiDugme, GradyanDugme, Hap, YuvarlakIkonDugme } from '@/components/sevdigim';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useNow } from '@/hooks/use-now';
import { personHistory } from '@/lib/activity';
import { useAuth } from '@/lib/auth';
import { pickAvatar, prepareAvatar } from '@/lib/avatar';
import type { PersonStats } from '@/lib/badges';
import { dokunus } from '@/lib/dokunus';
import { errorToMessage } from '@/lib/errors';
import { useFollow } from '@/lib/follow-context';
import { useKimGeliyo } from '@/lib/kimgeliyo-context';
import { profilBaglantisi } from '@/lib/paylasim-baglantisi';
import { CITY_MAX, ekDegisiklikleri } from '@/lib/profil-ekleri';
import { BIO_MAX, isValidUsername, normalizeBio, normalizeUsername, USERNAME_RULE_MESSAGE } from '@/lib/validation';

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
 * Profil (Sevdiğim Tasarım 52): ortalanmış halkalı avatar, ad, @kullanıcı adı, hakkında, Premium/burç hapı,
 * gradyan "Profili düzenle", Etkinlik / Arkadaş / Sosyal puan kartı (Arkadaş → Arkadaşlar sayfası), rozetler ve
 * geçmiş etkinlik akışı. Üst çubuk ortak sekme standardında (logo, zil, menü); "Paylaş" ve "Ayarlar" profil içeriğinde,
 * "Profili düzenle"nin yanında (iyileştirme Madde 6). İçerik uzunsa kayar; son satır alt menünün altında kalmaz (Screen).
 * Profil, fotoğraf, puan ve rozetler sunucudan (/auth/me, /me/avatar, /me/stats); yıl özeti telefonda etkinliklerden.
 */
export default function ProfileScreen() {
  const { session, profile, updateProfile, setAvatar, removeAvatar } = useAuth();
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
  const [city, setCity] = useState(profile?.city ?? '');
  const [favoriler, setFavoriler] = useState<string[]>(profile?.favorite_reasons ?? []);
  // Eski sunucu şehir/favori alanlarını göndermez: o zaman düzenleme alanları gizli kalır.
  const eklerAcik = profile?.city !== undefined;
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
      dokunus('tamam');
    } catch (e) {
      dokunus('eksik');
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
    setCity(profile?.city ?? '');
    setFavoriler(profile?.favorite_reasons ?? []);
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
      // Şehir ve sevdiği etkinlikler ayrı istekle, yalnızca değiştiyse: hata verirse geri kalan profil yine kaydedilmiş olur.
      const ekler = eklerAcik
        ? ekDegisiklikleri(
            { city: profile?.city ?? null, favorite_reasons: profile?.favorite_reasons ?? [] },
            { city, favorite_reasons: favoriler },
          )
        : {};
      if (Object.keys(ekler).length) {
        try {
          await updateProfile(ekler);
        } catch (e) {
          setEditing(false);
          setError(errorToMessage(e, 'Şehir ve sevdiğin etkinlikler kaydedilemedi.'));
          return;
        }
      }
      setEditing(false);
      setInfo('Profil kaydedildi.');
      dokunus('tamam');
    } catch (e) {
      dokunus('eksik');
      setError(errorToMessage(e, 'Profil kaydedilemedi.'));
    } finally {
      setSaving(false);
    }
  }

  const stats = myStats?.stats ?? EMPTY_STATS;
  const history = personHistory(selfId, events, now);
  const ad = profile?.full_name || profile?.username || 'Sen';

  const share = (
    <YuvarlakIkonDugme
      testID="profil-paylas"
      onPress={() => {
        if (selfId) void Share.share({ message: profilBaglantisi(selfId) }).catch(() => {});
      }}
      etiket="Profili paylaş"
      ikon="link"
    />
  );
  const gear = <YuvarlakIkonDugme testID="profil-ayarlar" onPress={() => router.push('/ayarlar')} etiket="Ayarlar" ikon={<ProfilIkon ad="ayar" size={22} color={Brand.text} />} />;
  const kamera = (
    <View style={styles.camera}>
      <ProfilIkon ad="kamera" size={14} color={Brand.koyuYazi} />
    </View>
  );

  return (
    <Screen header={<AppHeader back={false} />}>
      {editing ? (
        <>
          <View style={{ alignItems: 'center', gap: Bosluk.b6 }}>
            <ProfilKahraman
              ad={ad}
              url={profile?.avatar_url}
              onAvatar={photoLoading ? undefined : onChangePhoto}
              avatarTestID="profil-foto"
              avatarEtiket="Fotoğrafı değiştir"
              avatarEk={kamera}
            />
            {profile?.avatar_url ? (
              <Pressable testID="profil-foto-kaldir" onPress={onRemovePhoto} disabled={photoLoading} hitSlop={8} accessibilityRole="button" accessibilityLabel="Fotoğrafı kaldır" style={styles.linkDugme}>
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
            {eklerAcik ? (
              <>
                <Field
                  testID="profil-sehir"
                  label="Şehir (isteğe bağlı)"
                  value={city}
                  onChangeText={setCity}
                  maxLength={CITY_MAX}
                  placeholder="Örn. Bursa"
                  autoCapitalize="words"
                />
                <FavoriSecici value={favoriler} onChange={setFavoriler} />
              </>
            ) : null}
          </View>
          <View style={styles.actions}>
            <ErrorText>{error}</ErrorText>
            <InfoText>{info}</InfoText>
            <GradyanDugme testID="profil-kaydet" etiket="Kaydet" onPress={onSave} yukleniyor={saving} />
            <CizgiDugme etiket="Vazgeç" onPress={() => setEditing(false)} />
          </View>
        </>
      ) : (
        <>
          {/* Sevdiğim Tasarım 52: ortalanmış kimlik, Profili düzenle, sayılar, rozetler, geçmiş etkinlikler. */}
          <ProfilKahraman
            ad={ad}
            kullanici={profile?.username}
            bio={profile?.bio}
            url={profile?.avatar_url}
            onAvatar={photoLoading ? undefined : onChangePhoto}
            avatarTestID="profil-foto"
            avatarEtiket="Fotoğrafı değiştir"
            avatarEk={kamera}
            bioTestID="profil-bio-metin"
            ek={
              <View style={styles.cipler}>
                {premium.isPremium ? (
                  <Pressable onPress={() => router.push('/premium')} accessibilityRole="button" accessibilityLabel="Premium üyesin. Ayrıntıyı aç" testID="profil-premium" hitSlop={12} style={styles.premiumCip}>
                    <Hap etiket="Premium" ton="seftali" tur="cerceve" ikon="crown" />
                  </Pressable>
                ) : (
                  <Pressable onPress={() => router.push('/premium')} accessibilityRole="link" accessibilityLabel="Premium'u keşfet" testID="profil-premium-kesfet" hitSlop={12} style={styles.premiumCip}>
                    <Hap etiket="Premium ›" ton="seftali" />
                  </Pressable>
                )}
                <ZodiacBadge birthDate={profile?.birth_date} align="center" />
                <KonumRozeti city={profile?.city} testID="profil-konum" />
              </View>
            }
          />

          {/* Ana eylem gradyan; Paylaş ve Ayarlar yanında sade yuvarlak ikincil düğmeler. */}
          <View style={styles.eylemler}>
            <GradyanDugme testID="profil-duzenle" etiket="Profili düzenle" onPress={startEdit} ikon={<DugmeIkonu ad="notebook-pen" />} yukseklik={48} style={styles.duzenle} />
            {share}
            {gear}
          </View>

          <SayiKarti
            testID="takip-sayilari"
            ogeler={[
              { n: myStats ? stats.organized + stats.kept : null, etiket: 'Etkinlik' },
              {
                n: myCounts.following,
                etiket: 'Arkadaş',
                onPress: () => router.push('/takipciler'),
                testID: 'profil-arkadaslar',
                a11y: `${myCounts.following ?? '-'} arkadaş, ${myCounts.followers ?? '-'} takipçi. Arkadaşları aç`,
              },
              {
                n: myStats ? stats.score : null,
                etiket: 'Sosyal puan',
                onPress: () => router.push('/sosyal-puan'),
                testID: 'profil-puan-kutusu',
                a11y: `Sosyal puan ${myStats ? stats.score : '-'}. Ayrıntıyı aç`,
              },
            ]}
          />

          <SevdigiEtkinlikler keys={profile?.favorite_reasons} testID="profil-sevdigi" />

          {myStatsError ? <LoadError message={myStatsError} onRetry={refreshStats} testID="profil-puan-hata" /> : null}

          <ProfilBolum baslik="Rozetler" />
          <RozetSirasi view={myStats ?? null} onPress={() => router.push('/sosyal-puan')} testID="profil-rozetler" />

          <ProfilBolum
            baslik="Geçmiş etkinlikler"
            sag={
              history.length > 3 ? (
                <Pressable
                  testID="profil-gecmis-tumu"
                  onPress={() => openPerson(selfId)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Tüm geçmiş etkinlikler, ${history.length}`}
                  style={styles.linkDugme}>
                  <Text style={styles.link}>Tümü ({history.length})</Text>
                </Pressable>
              ) : null
            }
          />
          {!history.length ? <Text style={styles.muted}>Henüz etkinlik yok.</Text> : null}
          <GecmisAkisi items={history.slice(0, 3)} onOpen={(id) => router.push({ pathname: '/etkinlik/[id]', params: { id } })} />

          <View style={{ marginTop: Bosluk.b8 }}>
            <ErrorText>{error}</ErrorText>
            <InfoText>{info}</InfoText>
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  eylemler: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, marginTop: Bosluk.b16 },
  duzenle: { flex: 1, minWidth: 0 },
  camera: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Brand.lavanta,
    borderWidth: 2,
    borderColor: Brand.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Tasarım 352: Premium, burç ve konum ortada tek sıra; Premium hafif solda.
  cipler: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', alignSelf: 'stretch', gap: Bosluk.b8, marginTop: Bosluk.b8 },
  premiumCip: { marginRight: Bosluk.b4, marginTop: Bosluk.b6 },
  muted: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.textMuted },
  linkDugme: { minHeight: TOUCH_MIN, justifyContent: 'center' },
  link: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kart, color: Brand.lavanta },
  form: { gap: Bosluk.b16, marginTop: Bosluk.b20 },
  bioInput: { minHeight: 96, textAlignVertical: 'top' },
  actions: { gap: Bosluk.b12, paddingTop: Bosluk.b24 },
});
