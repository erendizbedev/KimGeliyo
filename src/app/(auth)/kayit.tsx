import type { ImagePickerAsset } from 'expo-image-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { BirthDateField } from '@/components/burc/birth-date-picker';
import { AltBaglanti, AuthScreen, AuthSus, Field, FormHatasi, FormKarti, PrimaryButton, type TextInputRef } from '@/components/auth-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Ikon } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { ETKIN_OLCEK } from '@/lib/arayuz-olcegi';
import { useAuth } from '@/lib/auth';
import { AuthError } from '@/lib/auth-service';
import { pickAvatar, prepareAvatar } from '@/lib/avatar';
import { dokunus } from '@/lib/dokunus';
import { errorToMessage } from '@/lib/errors';
import { SITE_ADRESI } from '@/lib/paylasim-baglantisi';
import { CITY_MAX, normalizeCity } from '@/lib/profil-ekleri';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, NAME_MAX, normalizeUsername, validateSignUp, type SignUpErrors, type SignUpForm } from '@/lib/validation';

type Alan = keyof SignUpForm;

/** Üye olurken kabul edilen metin (uygulamadaki Yasal sayfası oturum istediği için sitedeki sayfa açılır). */
const KOSULLAR_ADRESI = `${SITE_ADRESI}/kosullar.html`;

export default function SignUpScreen() {
  const { signUp, setAvatar } = useAuth();
  const [form, setForm] = useState<SignUpForm>({ fullName: '', username: '', password: '', passwordAgain: '' });
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [city, setCity] = useState('');
  const [photo, setPhoto] = useState<ImagePickerAsset | null>(null);
  /** Hatası gösterilecek alanlar: kullanıcı alandan çıkınca ya da "Üye ol"a basınca açılır. */
  const [touched, setTouched] = useState<Partial<Record<Alan, boolean>>>({});
  /** Sunucu tarafı (ör. kullanıcı adı alınmış) alan hatası; alan değişince silinir. */
  const [serverErrors, setServerErrors] = useState<SignUpErrors>({});
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const fullNameRef = useRef<TextInputRef>(null);
  const usernameRef = useRef<TextInputRef>(null);
  const passwordRef = useRef<TextInputRef>(null);
  const passwordAgainRef = useRef<TextInputRef>(null);

  const errors = validateSignUp(form);
  const hasErrors = Object.keys(errors).length > 0;
  const shown = (k: Alan) => serverErrors[k] ?? (touched[k] ? errors[k] : undefined);

  function set(k: Alan, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
    if (serverErrors[k]) setServerErrors((e) => ({ ...e, [k]: undefined }));
  }
  const touch = (k: Alan) => () => setTouched((t) => (t[k] ? t : { ...t, [k]: true }));

  async function onPick() {
    try {
      const asset = await pickAvatar();
      if (asset) setPhoto(asset);
    } catch (e) {
      setError(errorToMessage(e, 'Fotoğraf seçilemedi.'));
    }
  }

  async function onSubmit() {
    if (loading) return;
    setError('');
    setTouched({ fullName: true, username: true, password: true, passwordAgain: true });
    const first = (['fullName', 'username', 'password', 'passwordAgain'] as const).find((k) => errors[k]);
    if (first) {
      setSubmitted(true);
      dokunus('eksik');
      if (first === 'fullName') fullNameRef.current?.focus();
      else if (first === 'username') usernameRef.current?.focus();
      else if (first === 'password') passwordRef.current?.focus();
      else if (first === 'passwordAgain') passwordAgainRef.current?.focus();
      return;
    }
    setLoading(true);
    try {
      await signUp({ fullName: form.fullName.trim(), username: normalizeUsername(form.username), password: form.password, birthDate, city: normalizeCity(city) || null });
      dokunus('oldu');
      if (photo) {
        // Fotoğraf kaydedilemezse hesap yine açılır; Profil'den tekrar eklenebilir.
        await prepareAvatar(photo)
          .then(setAvatar)
          .catch(() => {});
      }
    } catch (e) {
      dokunus('olmadi');
      if (e instanceof AuthError && (e.code === 'username_taken' || e.code === 'invalid_username')) {
        setServerErrors({ username: errorToMessage(e) });
        usernameRef.current?.focus();
      } else {
        setError(errorToMessage(e));
      }
    } finally {
      setLoading(false);
    }
  }

  const adUygun = !!form.username && !errors.username && !serverErrors.username;
  const sifreHatasi = shown('password') ?? shown('passwordAgain');
  // İki kart: üstte zorunlu 4 alan, altta isteğe bağlılar; hepsi 360x800 ekrana kaydırmadan sığar.
  return (
    <AuthScreen
      title="Üye ol"
      subtitle="Bir dakikada hazırsın."
      sus={<AuthSus ikon="bell" />}
      onGeri={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      alt={
        <>
          <PrimaryButton testID="kayit-gonder" title="Üye ol" onPress={onSubmit} loading={loading} />
          <Pressable
            testID="kayit-kosullar"
            onPress={() => Linking.openURL(KOSULLAR_ADRESI).catch(() => {})}
            accessibilityRole="link"
            accessibilityLabel="Üye olarak Kullanım Koşulları'nı kabul edersin. Koşulları oku"
            style={styles.kosulKutu}>
            <Text style={styles.kosul} maxFontSizeMultiplier={1.3}>
              Üye olarak <Text style={styles.kosulVurgu}>Kullanım Koşulları</Text>&apos;nı kabul edersin.
            </Text>
          </Pressable>
          <AltBaglanti testID="kayit-giris-yap" soru="Zaten üye misin?" eylem="Giriş yap" onPress={() => router.replace('/giris')} />
        </>
      }>
      <FormKarti>
        <Field
          ikon="notebook-pen"
          kompakt
          ref={fullNameRef}
          testID="kayit-ad"
          label="Adın ve soyadın"
          value={form.fullName}
          onChangeText={(t) => set('fullName', t)}
          onBlur={touch('fullName')}
          error={shown('fullName')}
          maxLength={NAME_MAX}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => usernameRef.current?.focus()}
        />
        <Field
          ikon="user"
          kompakt
          ref={usernameRef}
          testID="kayit-kullanici"
          label="Kullanıcı adı"
          value={form.username}
          onChangeText={(t) => set('username', t.toLocaleLowerCase('en-US').replace(/\s/g, ''))}
          onBlur={touch('username')}
          error={shown('username')}
          hint="3-20 karakter: küçük harf, rakam, nokta, _"
          sag={adUygun ? <Icon name="circle-check" size={Ikon.orta * ETKIN_OLCEK} color={Brand.success} /> : undefined}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          maxLength={20}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <View style={styles.sifreler}>
          <View style={styles.satir}>
            <View style={styles.yarim}>
              <Field
                etiketsiz
                altsiz
                kompakt
                ref={passwordRef}
                testID="kayit-sifre"
                label="Şifre"
                value={form.password}
                onChangeText={(t) => set('password', t)}
                onBlur={touch('password')}
                error={shown('password')}
                hint={`En az ${MIN_PASSWORD_LENGTH} karakter`}
                secureTextEntry
                maxLength={MAX_PASSWORD_LENGTH}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => passwordAgainRef.current?.focus()}
              />
            </View>
            <View style={styles.yarim}>
              <Field
                etiketsiz
                altsiz
                kompakt
                ref={passwordAgainRef}
                testID="kayit-sifre-tekrar"
                label="Şifre (tekrar)"
                placeholder="Tekrar"
                value={form.passwordAgain}
                onChangeText={(t) => set('passwordAgain', t)}
                onBlur={touch('passwordAgain')}
                error={shown('passwordAgain')}
                secureTextEntry
                maxLength={MAX_PASSWORD_LENGTH}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="done"
              />
            </View>
          </View>
          {/* Dar iki alanın altında tek ortak satır: hata yarım genişlikte üç satıra bölünmesin. */}
          <Text style={[styles.ipucu, !!sifreHatasi && styles.ipucuHata]} accessibilityLiveRegion={sifreHatasi ? 'polite' : undefined}>
            {sifreHatasi ?? `Şifre en az ${MIN_PASSWORD_LENGTH} karakter olmalı.`}
          </Text>
        </View>
      </FormKarti>
      <FormKarti>
        <View style={styles.istegeUst}>
          <Pressable onPress={onPick} testID="kayit-foto" style={styles.avatarWrap} accessibilityRole="button" accessibilityLabel={photo ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle (isteğe bağlı)'}>
            {photo ? (
              <Image source={{ uri: photo.uri }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarEmpty]}>
                <Icon name="camera" size={Ikon.buyuk * ETKIN_OLCEK} color={Brand.text} />
              </View>
            )}
            <View style={styles.arti}>
              <Icon name="plus" size={Ikon.kucuk * ETKIN_OLCEK} color={Brand.koyuYazi} strokeWidth={3} />
            </View>
          </Pressable>
          <View style={styles.istegeYazilar}>
            <Text style={styles.istegeBaslik} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
              İsteğe bağlı
            </Text>
            <Text style={styles.ipucu} maxFontSizeMultiplier={1.3}>
              Sonra profilinden de ekleyebilirsin.
            </Text>
          </View>
        </View>
        <BirthDateField sade value={birthDate} onChange={setBirthDate} testID="kayit-dogum" />
        <Field
          ikon="map-pin"
          kompakt
          testID="kayit-sehir"
          label="Şehir"
          value={city}
          onChangeText={setCity}
          maxLength={CITY_MAX}
          autoCapitalize="words"
          autoComplete="off"
          returnKeyType="done"
        />
      </FormKarti>
      <FormHatasi>{error || (submitted && hasErrors ? 'Pembe işaretli alanları düzelt.' : '')}</FormHatasi>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: 'row', alignItems: 'flex-start', gap: Bosluk.b8 },
  yarim: { flex: 1, minWidth: 0 },
  sifreler: { gap: Bosluk.b6 },
  ipucu: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  ipucuHata: { color: Brand.danger },
  istegeUst: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b14 },
  istegeYazilar: { flex: 1, minWidth: 0, gap: Bosluk.b2 },
  istegeBaslik: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.text },
  avatarWrap: { width: 58, height: 58 },
  avatar: { width: 58, height: 58, borderRadius: 29 },
  avatarEmpty: {
    backgroundColor: Brand.black,
    borderWidth: 1.5,
    borderColor: Brand.lavanta,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arti: { position: 'absolute', right: -2, bottom: -2, width: 22, height: 22, borderRadius: 11, backgroundColor: Brand.lavanta, alignItems: 'center', justifyContent: 'center' },
  kosulKutu: { minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  kosul: { fontFamily: BrandFonts.body, fontSize: Yazi.metin, lineHeight: 20, color: Brand.textMuted, textAlign: 'center' },
  kosulVurgu: { fontFamily: BrandFonts.bodySemiBold, color: Brand.lavanta },
});
