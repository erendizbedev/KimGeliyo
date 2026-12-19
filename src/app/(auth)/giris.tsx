import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { AltBaglanti, AuthScreen, AuthSus, ErrorText, Field, FormKarti, PrimaryButton, SagBaglanti, VeyaCizgisi, type TextInputRef } from '@/components/auth-ui';
import { Dugme } from '@/components/ui/dugme';
import { Icon } from '@/components/kimgeliyo/icon';
import { Brand } from '@/constants/brand';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { acilisSesiniAtla, sesCal } from '@/lib/ses';

export default function SignInScreen() {
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<TextInputRef>(null);

  async function onSubmit() {
    if (loading) return;
    setError('');
    if (!username.trim() || !password) return setError('Kullanıcı adını ve şifreni yaz.');
    setLoading(true);
    try {
      // Oturum açılınca ana akış açılır; giriş sesi çalacağı için açılış sesi (marka) çakışmasın.
      acilisSesiniAtla();
      await signIn(username, password); // Başarılıysa yönlendirme otomatik.
      sesCal('giris_basarili');
    } catch (e) {
      setError(errorToMessage(e));
    } finally {
      setLoading(false);
    }
  }

  // Yeni-1 tasarımı 2: Google düğmesi yok; "veya" altında Telefonla giriş.
  return (
    <AuthScreen
      title="Giriş yap"
      subtitle="Tekrar hoş geldin."
      sus={<AuthSus ikon="bell" />}
      onGeri={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      alt={
        <>
          <AltBaglanti soru="Hesabın yok mu?" eylem="Kayıt ol" onPress={() => router.replace('/kayit')} />
          <PrimaryButton testID="giris-gonder" title="Giriş yap" onPress={onSubmit} loading={loading} ok />
        </>
      }>
      <FormKarti>
        <Field
          ikon="user"
          testID="giris-kullanici"
          label="Kullanıcı adı"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <Field
          ikon="lock"
          ref={passwordRef}
          testID="giris-sifre"
          label="Şifre"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={onSubmit}
        />
        <SagBaglanti testID="giris-sifremi-unuttum" title="Şifremi unuttum" onPress={() => router.push('/sifremi-unuttum')} />
      </FormKarti>
      <ErrorText>{error}</ErrorText>
      <VeyaCizgisi />
      <Dugme
        testID="giris-telefon"
        tur="ikinci"
        etiket="Telefonla giriş"
        yukseklik={48}
        ikon={<Icon name="phone" size={20} color={Brand.text} />}
        onPress={() => router.push('/telefon')}
      />
    </AuthScreen>
  );
}
