import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Pressable, Share, StyleSheet, View } from 'react-native';

import { ErrorText, Field, InfoText } from '@/components/auth-ui';
import { BirthDateField } from '@/components/burc/birth-date-picker';
import { ZodiacBadge } from '@/components/burc/zodiac-badge';
import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { BosDurumKarti } from '@/components/kimgeliyo/bos-durum-karti';
import { ListeIskelet } from '@/components/kimgeliyo/iskelet-kart';
import { LoadError } from '@/components/kimgeliyo/load-error';
import { FavoriSecici, KonumRozeti, SevdigiEtkinlikler } from '@/components/profil/profil-ekleri';
import { ProfilIkon } from '@/components/profil/profil-ikon';
import {
  DugmeIkonu,
  GecmisAkisi,
  HalkaliAvatar,
  HapDugme,
  ProfilKahraman,
  RozetSirasi,
  SayiKarti,
  zamanaGoreAyir,
} from '@/components/profil/sevdigim-profil';
import { BolumBasligi, CizgiDugme, GradyanDugme, Hap, SayfaBasligi, TehlikeDugme, YuvarlakIkonDugme } from '@/components/sevdigim';
import { confirmAction } from '@/components/takip/onay';
import { Brand } from '@/constants/brand';
import { Bosluk } from '@/constants/olcu';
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
import { BIO_MAX, isValidUsername, NAME_MAX, normalizeBio, normalizeUsername, USERNAME_RULE_MESSAGE } from '@/lib/validation';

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
  const [city, setCity] = useState(profile?.city ?? '');
  const [favoriler, setFavoriler] = useState<string[]>(profile?.favorite_reasons ?? []);
  // Eski sunucu şehir/favori alanlarını göndermez: o zaman düzenleme alanları gizli kalır.
  const eklerAcik = profile?.city !== undefined;
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  // Sekme açıkken Ayarlar'dan yeniden gelinirse de düzenleme açılsın (sayfa yeniden kurulmaz).
  const [sonDuzenle, setSonDuzenle] = useState(duzenle);
  if (duzenle !== sonDuzenle) {
    setSonDuzenle(duzenle);
    if (duzenle === '1' && !editing) startEdit();
  }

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

  function bitir() {
    setEditing(false);
    if (duzenle) router.setParams({ duzenle: undefined });
  }

  const degisti =
    fullName !== (profile?.full_name ?? '') ||
    username !== (profile?.username ?? '') ||
    birthDate !== (profile?.birth_date ?? null) ||
    bio !== (profile?.bio ?? '') ||
    city !== (profile?.city ?? '') ||
    favoriler.join() !== (profile?.favorite_reasons ?? []).join();

  /** Vazgeç ve sistem geri tuşu: yazdıkları kaybolacaksa önce sorar. */
  async function vazgec() {
    if (saving) return;
    if (degisti && !(await confirmAction('Değişiklikler silinsin mi?', 'Yaptığın değişiklikler kaydedilmedi.', 'Sil'))) return;
    setError('');
    setInfo('');
    bitir();
  }
  useFocusEffect(
    useCallback(() => {
      if (!editing) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        void vazgec();
        return true;
      });
      return () => sub.remove();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editing, degisti, saving, duzenle]),
  );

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
          bitir();
          setError(errorToMessage(e, 'Şehir ve sevdiğin etkinlikler kaydedilemedi.'));
          return;
        }
      }
      bitir();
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
  const { yaklasan, gecmis } = zamanaGoreAyir(personHistory(selfId, events, now), now);
  // Geçmişi olmayan yeni kullanıcı yaklaşan etkinliklerini görür; ikisi de yoksa ilk etkinliğe çağrı.
  const akis = gecmis.length ? gecmis : yaklasan;
  const ad = profile?.full_name || profile?.username || 'Sen';

  const share = (
    <YuvarlakIkonDugme
      testID="profil-paylas"
      onPress={() => {
        if (selfId) void Share.share({ message: profilBaglantisi(selfId) }).catch(() => {});
      }}
      etiket="Profili paylaş"
      ikon="share-2"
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
          <SayfaBasligi baslik="Profili düzenle" />
          <View style={styles.fotoSatir}>
            <Pressable testID="profil-foto" onPress={photoLoading ? undefined : onChangePhoto} accessibilityRole="button" accessibilityLabel="Fotoğrafı değiştir" hitSlop={6}>
              <HalkaliAvatar ad={ad} url={profile?.avatar_url} boyut={64} />
              {kamera}
            </Pressable>
            <View style={styles.fotoDugmeler}>
              <HapDugme sade etiket={photoLoading ? 'Yükleniyor' : 'Fotoğrafı değiştir'} kapali={photoLoading} onPress={onChangePhoto} />
              {profile?.avatar_url ? (
                <TehlikeDugme testID="profil-foto-kaldir" etiket="Kaldır" erisimEtiketi="Fotoğrafı kaldır" onPress={onRemovePhoto} kapali={photoLoading} yukseklik={40} />
              ) : null}
            </View>
          </View>
          <View style={styles.form}>
            <Field testID="profil-ad" label="Ad Soyad" value={fullName} onChangeText={setFullName} maxLength={NAME_MAX} />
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
            <View style={styles.yarimlar}>
              <CizgiDugme testID="profil-vazgec" etiket="Vazgeç" yukseklik={52} onPress={vazgec} style={styles.yarim} />
              <GradyanDugme testID="profil-kaydet" etiket="Kaydet" yukseklik={52} onPress={onSave} yukleniyor={saving} style={styles.yarim} />
            </View>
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
                  <Pressable onPress={() => router.push('/premium')} accessibilityRole="button" accessibilityLabel="Premium üyesin. Ayrıntıyı aç" testID="profil-premium" hitSlop={10}>
                    <Hap etiket="Premium" ton="seftali" tur="cerceve" ikon="crown" />
                  </Pressable>
                ) : (
                  <Pressable onPress={() => router.push('/premium')} accessibilityRole="link" accessibilityLabel="Premium'u keşfet" testID="profil-premium-kesfet" hitSlop={10}>
                    <Hap etiket="Premium ol" ton="seftali" ikon="crown" />
                  </Pressable>
                )}
                <ZodiacBadge birthDate={profile?.birth_date} align="center" />
                <KonumRozeti city={profile?.city} testID="profil-konum" />
              </View>
            }
          />

          {/* Ana eylem gradyan; Paylaş ve Ayarlar yanında sade yuvarlak ikincil düğmeler. */}
          <View style={styles.eylemler}>
            <GradyanDugme testID="profil-duzenle" etiket="Profili düzenle" onPress={startEdit} ikon={<DugmeIkonu ad="notebook-pen" />} yukseklik={52} style={styles.duzenle} />
            {share}
            {gear}
          </View>

          <ErrorText>{error}</ErrorText>
          <InfoText>{info}</InfoText>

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

          <BolumBasligi baslik="Rozetler" />
          <RozetSirasi view={myStats ?? null} onPress={() => router.push('/sosyal-puan')} testID="profil-rozetler" />

          {akis.length ? (
            <>
              <BolumBasligi
                baslik={gecmis.length ? 'Geçmiş etkinlikler' : 'Yaklaşan etkinlikler'}
                onTumu={akis.length > 3 ? () => router.navigate({ pathname: '/etkinlikler', params: { sekme: gecmis.length ? 'gecmis' : 'siradaki' } }) : undefined}
                testID="profil-gecmis-tumu"
              />
              <GecmisAkisi items={akis.slice(0, 3)} onOpen={(id) => router.push({ pathname: '/etkinlik/[id]', params: { id } })} />
            </>
          ) : eventsStatus === 'loading' ? (
            <View style={styles.bosluk}>
              <ListeIskelet adet={2} />
            </View>
          ) : eventsStatus === 'ready' ? (
            <View style={styles.bosluk}>
              <BosDurumKarti
                testID="profil-bos"
                ikon="calendar-days"
                baslik="İlk etkinliğini oluştur"
                aciklama="Arkadaşlarını topla. Biten etkinliklerin burada birikir, puanın ve rozetlerin büyür."
                eylemler={<CizgiDugme testID="profil-etkinlik-olustur" etiket="Etkinlik oluştur" ikon="plus" yukseklik={52} onPress={() => router.push('/yeni-etkinlik')} />}
              />
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  eylemler: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, marginTop: Bosluk.b10 },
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
  // Tasarım 352: Premium, burç ve konum ortada tek sıra.
  cipler: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', alignSelf: 'stretch', gap: Bosluk.b6, marginTop: Bosluk.b6 },
  bosluk: { marginTop: Bosluk.b18 },
  fotoSatir: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  fotoDugmeler: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Bosluk.b8 },
  form: { gap: Bosluk.b14, marginTop: Bosluk.b16 },
  yarimlar: { flexDirection: 'row', flexWrap: 'wrap', gap: Bosluk.b10 },
  yarim: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  bioInput: { minHeight: 80, textAlignVertical: 'top' },
  actions: { gap: Bosluk.b12, paddingTop: Bosluk.b18 },
});
