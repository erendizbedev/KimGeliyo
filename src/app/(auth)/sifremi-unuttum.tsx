import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { AuthScreen, ErrorText, Field, FormFrame, PrimaryButton, type TextInputRef } from '@/components/auth-ui';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';
import { acilisSesiniAtla, sesCal } from '@/lib/ses';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@/lib/validation';

/** Şifremi unuttum: kullanıcı adı + kurtarma kodu ile yeni şifre (api/API.md, POST /auth/reset-password). */
export default function ForgotPasswordScreen() {
  const { resetPassword } = useAuth();
  const [username, setUsername] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [passwordAgain, setPasswordAgain] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const codeRef = useRef<TextInputRef>(null);
  const passwordRef = useRef<TextInputRef>(null);
  const againRef = useRef<TextInputRef>(null);

  async function onSubmit() {
    if (loading) return;
    setError('');
    if (!username.trim()) return setError('Kullanıcı adını yaz.');
    if (!code.trim()) return setError('Kurtarma kodunu yaz.');
    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
      return setError(`Yeni şifre ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} karakter olmalı.`);
    }
    if (password !== passwordAgain) return setError('Yeni şifreler aynı değil.');
    setLoading(true);
    try {
      acilisSesiniAtla();
      // Başarılıysa oturum açılır, yeni kurtarma kodu gösterilir ve ana akış açılır.
      await resetPassword({ username, recoveryCode: code, newPassword: password });
      sesCal('giris_basarili');
    } catch (e) {
      setError(errorToMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen
      title="Şifremi unuttum"
      subtitle="Kurtarma kodunla yeni şifre belirle."
      onGeri={() => (router.canGoBack() ? router.back() : router.replace('/giris'))}
    >
      <FormFrame>
        <Field
          testID="sifirla-kullanici"
          label="Kullanıcı adı"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => codeRef.current?.focus()}
        />
        <Field
          ref={codeRef}
          testID="sifirla-kod"
          label="Kurtarma kodu"
          hint="Ör. ABCDE-FGHJK-LMNPQ-RSTUV"
          value={code}
          onChangeText={setCode}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <Field
          ref={passwordRef}
          testID="sifirla-sifre"
          label="Yeni şifre"
          hint={`En az ${MIN_PASSWORD_LENGTH} karakter.`}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => againRef.current?.focus()}
        />
        <Field
          ref={againRef}
          testID="sifirla-sifre-tekrar"
          label="Yeni şifre (tekrar)"
          value={passwordAgain}
          onChangeText={setPasswordAgain}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={onSubmit}
        />
      </FormFrame>
      <ErrorText>{error}</ErrorText>
      <PrimaryButton testID="sifirla-gonder" title="Şifreyi sıfırla" onPress={onSubmit} loading={loading} />
      <PrimaryButton title="Giriş ekranına dön" variant="text" onPress={() => (router.canGoBack() ? router.back() : router.replace('/giris'))} />
    </AuthScreen>
  );
}
