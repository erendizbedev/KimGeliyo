import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthScreen, AuthSus, ErrorText, Field, FormKarti, PrimaryButton, type TextInputRef } from '@/components/auth-ui';
import { Icon } from '@/components/kimgeliyo/icon';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useAuth } from '@/lib/auth';
import { dokunus } from '@/lib/dokunus';
import { errorToMessage } from '@/lib/errors';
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

  const geri = () => (router.canGoBack() ? router.back() : router.replace('/giris'));

  async function onSubmit() {
    if (loading) return;
    setError('');
    const eksik = (mesaj: string) => {
      dokunus('eksik');
      setError(mesaj);
    };
    if (!username.trim()) return eksik('Kullanıcı adını yaz.');
    if (!code.trim()) return eksik('Kurtarma kodunu yaz.');
    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
      return eksik(`Yeni şifre ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} karakter olmalı.`);
    }
    if (password !== passwordAgain) return eksik('Yeni şifreler aynı değil.');
    setLoading(true);
    try {
      // Başarılıysa oturum açılır, yeni kurtarma kodu gösterilir ve ana akış açılır.
      await resetPassword({ username, recoveryCode: code, newPassword: password });
      dokunus('oldu');
    } catch (e) {
      setError(errorToMessage(e));
      dokunus('olmadi');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScreen
      title="Şifremi unuttum"
      subtitle="Kurtarma kodunla yeni şifre belirle."
      sus={<AuthSus ikon="key-round" boyut={112} />}
      onGeri={geri}
      alt={
        <>
          <Pressable onPress={geri} accessibilityRole="link" accessibilityLabel="Giriş ekranına dön" hitSlop={8} style={styles.don}>
            <Icon name="chevron-left" size={18} color={Brand.textMuted} />
            <Text style={styles.donYazi}>Giriş ekranına dön</Text>
          </Pressable>
          <PrimaryButton testID="sifirla-gonder" title="Şifreyi sıfırla" onPress={onSubmit} loading={loading} ok />
        </>
      }>
      <FormKarti>
        <Field
          ikon="user"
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
          ikon="key-round"
          testID="sifirla-kod"
          label="Kurtarma kodu"
          placeholder="Kurtarma kodu"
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
          ikon="lock"
          testID="sifirla-sifre"
          label="Yeni şifre"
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
          ikon="lock"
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
      </FormKarti>
      <View style={styles.not}>
        <Icon name="info" size={16} color={Brand.textMuted} />
        <Text style={styles.notYazi}>Kurtarma kodu kayıt olurken verildi.</Text>
      </View>
      <ErrorText>{error}</ErrorText>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  not: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, marginTop: -Bosluk.b4, paddingHorizontal: Bosluk.b4 },
  notYazi: { flex: 1, fontFamily: BrandFonts.body, fontSize: Yazi.metin, color: Brand.textMuted },
  don: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Bosluk.b6, minHeight: 44 },
  donYazi: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Brand.textMuted },
});
