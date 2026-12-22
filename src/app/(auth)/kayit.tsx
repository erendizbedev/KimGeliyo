import type { ImagePickerAsset } from 'expo-image-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BirthDateField } from '@/components/burc/birth-date-picker';
import { AuthScreen, AuthSus, Brand, ErrorText, Field, FormKarti, PrimaryButton, type TextInputRef } from '@/components/auth-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { BrandFonts, Brand as Renk } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { AuthError } from '@/lib/auth-service';
import { pickAvatar, prepareAvatar } from '@/lib/avatar';
import { dokunus } from '@/lib/dokunus';
import { errorToMessage } from '@/lib/errors';
import { CITY_MAX, normalizeCity } from '@/lib/profil-ekleri';
import { MAX_PASSWORD_LENGTH, normalizeUsername, validateSignUp, type SignUpErrors, type SignUpForm } from '@/lib/validation';
import { Bosluk } from '@/constants/olcu';

type Alan = keyof SignUpForm;

export default function SignUpScreen() {
  const { signUp, setAvatar } = useAuth();
  const [form, setForm] = useState<SignUpForm>({ fullName: '', username: '', password: '', passwordAgain: '' });
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [city, setCity] = useState('');
  const [photo, setPhoto] = useState<ImagePickerAsset | null>(null);
  /** Hatası gösterilecek alanlar: kullanıcı alandan çıkınca ya da "Hesap oluştur"a basınca açılır. */
  const [touched, setTouched] = useState<Partial<Record<Alan, boolean>>>({});
  /** Sunucu tarafı (ör. kullanıcı adı alınmış) alan hatası; alan değişince silinir. */
  const [serverErrors, setServerErrors] = useState<SignUpErrors>({});
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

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
      if (first === 'username') usernameRef.current?.focus();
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
        await setAvatar(await prepareAvatar(photo)).catch(() => {});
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

  // Yeni-1 tasarımı 3: 6 bilgi tek ekranda (alanlar 48 dp), Google düğmesi yok.
  const adUygun = !!form.username && !errors.username && !serverErrors.username;
  return (
    <AuthScreen
      title="Hesap oluştur"
      subtitle="Profilini oluştur, hemen başla."
      sus={<AuthSus ikon="bell" boyut={104} />}
      onGeri={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      alt={
        <>
          <Text style={styles.kosul} numberOfLines={1} adjustsFontSizeToFit>
            Kayıt olarak <Text style={styles.kosulVurgu}>Kullanım Koşulları</Text>&apos;nı kabul edersin.
          </Text>
          <PrimaryButton testID="kayit-gonder" title="Kayıt ol" onPress={onSubmit} loading={loading} ok />
        </>
      }>
      <FormKarti>
        <View style={styles.satir}>
          <Pressable onPress={onPick} style={styles.avatarWrap} accessibilityRole="button" accessibilityLabel={photo ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle (isteğe bağlı)'}>
            {photo ? (
              <Image source={{ uri: photo.uri }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarEmpty]}>
                <Icon name="camera" size={22} color={Brand.cream} />
              </View>
            )}
            <View style={styles.arti}>
              <Icon name="plus" size={14} color={Brand.black} strokeWidth={3} />
            </View>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Field
              etiketsiz
              kompakt
              testID="kayit-ad"
              label="Adın ve soyadın"
              value={form.fullName}
              onChangeText={(t) => set('fullName', t)}
              onBlur={touch('fullName')}
              error={shown('fullName')}
              maxLength={80}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => usernameRef.current?.focus()}
            />
          </View>
        </View>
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
          sag={adUygun ? <Icon name="circle-check" size={20} color={Renk.success} /> : undefined}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          placeholder="Kullanıcı adı (ornek_ad)"
          maxLength={20}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <View style={styles.satir}>
          <View style={styles.yarim}>
            <Field
              etiketsiz
              kompakt
              ref={passwordRef}
              testID="kayit-sifre"
              label="Şifre"
              value={form.password}
              onChangeText={(t) => set('password', t)}
              onBlur={touch('password')}
              error={shown('password')}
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
        <BirthDateField sade value={birthDate} onChange={setBirthDate} testID="kayit-dogum" />
        <Field
          ikon="map-pin"
          kompakt
          testID="kayit-sehir"
          label="Şehir (isteğe bağlı)"
          placeholder="Şehir (isteğe bağlı)"
          value={city}
          onChangeText={setCity}
          maxLength={CITY_MAX}
          autoCapitalize="words"
          autoComplete="off"
          returnKeyType="done"
        />
      </FormKarti>
      <ErrorText>{error || (submitted && hasErrors ? 'Kırmızı işaretli alanları düzelt.' : '')}</ErrorText>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  satir: { flexDirection: 'row', alignItems: 'flex-start', gap: Bosluk.b8 },
  yarim: { flex: 1, minWidth: 0 },
  avatarWrap: { width: 52, height: 52 },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  avatarEmpty: {
    backgroundColor: Brand.black,
    borderWidth: 1.5,
    borderColor: Brand.yellow,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arti: { position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: Brand.yellow, alignItems: 'center', justifyContent: 'center' },
  kosul: { fontFamily: BrandFonts.body, fontSize: Yazi.kucuk, color: Brand.muted, textAlign: 'center' },
  kosulVurgu: { fontFamily: BrandFonts.bodySemiBold, color: Brand.cream },
});
