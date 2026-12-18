import { useState, type ComponentRef, type PropsWithChildren, type Ref } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, SvgXml } from 'react-native-svg';

import { Dugme } from '@/components/ui/dugme';
import { useKlavyeKaydirma } from '@/hooks/use-klavye';
import type { SocialProvider } from '@/lib/auth-service';
import { Yazi, YaziSatir } from '@/constants/yazi';
import { Brand as Renk } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { KAPI_SANAT_ORAN, KAPI_SANAT_SVG } from '@/components/giris/kapi-svg';

export const Brand = {
  black: Renk.black,
  panel: Renk.surface,
  border: Renk.line,
  yellow: Renk.yellow,
  yellowDark: Renk.yellowDark,
  cream: Renk.text,
  muted: Renk.textMuted,
  error: Renk.danger,
  display: 'BricolageGrotesque-Medium',
} as const;

const KUCUK_LOGO = 84;

/**
 * "Kapı Girişi" stili — giriş/kayıt ekranlarının ortak iskeleti (Tasarım 16-17): üstte "‹ Geri" (onGeri verilirse) ve küçük logo,
 * beyaz başlık, gri alt başlık; içerik yukarıdan aşağı akar.
 */
export function AuthScreen({
  title,
  subtitle,
  onGeri,
  children,
}: PropsWithChildren<{ title: string; subtitle?: string; onGeri?: () => void }>) {
  // Klavye açılınca odaktaki kutu klavyenin üstüne kaysın.
  const { ref: kaydirmaRef, onScroll, scrollEventThrottle } = useKlavyeKaydirma();
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          ref={kaydirmaRef}
          onScroll={onScroll}
          scrollEventThrottle={scrollEventThrottle}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          {onGeri ? (
            <Pressable onPress={onGeri} accessibilityRole="button" accessibilityLabel="Geri" hitSlop={12} style={styles.geri}>
              <Text style={styles.geriYazi}>‹  Geri</Text>
            </Pressable>
          ) : null}
          <SvgXml xml={KAPI_SANAT_SVG} width={KUCUK_LOGO * KAPI_SANAT_ORAN} height={KUCUK_LOGO} style={styles.logo} accessibilityLabel="Kim Geliyo?" />
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={styles.body}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Field'a verilecek ref türü (odak için .focus()). */
export type TextInputRef = ComponentRef<typeof TextInput>;

/** Yazı alanlarını alt alta dizen sade grup (Tasarım 16: çerçeve yok, alanlar kendi çizgisiyle). */
export function FormFrame({ children }: PropsWithChildren) {
  return <View style={styles.frame}>{children}</View>;
}

/**
 * Yazı alanı. secureTextEntry verilirse sağda şifreyi göster/gizle göz ikonu çıkar.
 * error verilirse çerçeve kırmızı olur ve hata alanın altında yazar; yoksa hint (ipucu) gösterilir.
 */
export function Field({
  label,
  error,
  hint,
  secureTextEntry,
  onFocus,
  onBlur,
  style,
  ref,
  ...props
}: TextInputProps & { label: string; error?: string; hint?: string; ref?: Ref<TextInputRef> }) {
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  const isPassword = !!secureTextEntry;
  const alt = error || hint;
  return (
    <View style={{ gap: Bosluk.b6 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputBox, focused && styles.inputBoxFocused, !!error && styles.inputBoxError]}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={alt || undefined}
          placeholderTextColor={Brand.muted}
          style={[styles.input, style]}
          secureTextEntry={isPassword && hidden}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...props}
        />
        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Şifreyi göster' : 'Şifreyi gizle'}
            hitSlop={8}
            onPress={() => setHidden((h) => !h)}
            style={styles.eye}>
            <GozIkon acik={!hidden} />
          </Pressable>
        ) : null}
      </View>
      {alt ? (
        <Text style={error ? styles.fieldError : styles.fieldHint} accessibilityLiveRegion={error ? 'polite' : undefined}>
          {alt}
        </Text>
      ) : null}
    </View>
  );
}

function GozIkon({ acik }: { acik: boolean }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={Brand.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <Path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
      {acik ? null : <Path d="M3 3l18 18" />}
    </Svg>
  );
}

/** Alt bağlantı: gri soru + sarı eylem, örn. "Hesabın yok mu? Kayıt ol". */
export function AltBaglanti({ soru, eylem, onPress, testID }: { soru: string; eylem: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="link" accessibilityLabel={`${soru} ${eylem}`} hitSlop={8} style={styles.altBaglanti}>
      <Text style={styles.altSoru}>
        {soru} <Text style={styles.altEylem}>{eylem}</Text>
      </Text>
    </Pressable>
  );
}

/** Sağa yaslı küçük sarı bağlantı, örn. şifre alanının altındaki "Şifremi unuttum". */
export function SagBaglanti({ title, onPress, testID }: { title: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="link" hitSlop={10} style={styles.sagBaglanti}>
      <Text style={styles.sagBaglantiYazi}>{title}</Text>
    </Pressable>
  );
}

/** "veya" çizgisi ve Google butonu. */
export function SocialButtons({
  action,
  onPress,
  busy,
}: {
  action: string;
  onPress: (provider: SocialProvider) => void;
  busy?: SocialProvider | null;
}) {
  return (
    <View style={{ gap: Bosluk.b12 }}>
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>veya</Text>
        <View style={styles.dividerLine} />
      </View>
      <Pressable
        testID="google-giris"
        accessibilityRole="button"
        accessibilityLabel={`Google ile ${action}`}
        disabled={!!busy}
        onPress={() => onPress('google')}
        style={({ pressed }) => [styles.social, pressed && { opacity: 0.8 }]}>
        {busy === 'google' ? (
          <ActivityIndicator color={Brand.cream} />
        ) : (
          <>
            <GoogleLogo />
            <Text style={styles.socialLabel}>Google ile {action}</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

function GoogleLogo() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading,
  variant = 'solid',
  testID,
}: {
  title: string;
  testID?: string;
  onPress: () => void;
  loading?: boolean;
  variant?: 'solid' | 'outline' | 'text';
}) {
  return (
    <Dugme
      testID={testID}
      etiket={title}
      tur={variant === 'solid' ? 'ana' : variant === 'outline' ? 'ikinci' : 'metin'}
      yukleniyor={loading}
      onPress={onPress}
      yukseklik={variant === 'text' ? 44 : 56}
    />
  );
}

export function ErrorText({ children }: PropsWithChildren) {
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

export function InfoText({ children }: PropsWithChildren) {
  if (!children) return null;
  return <Text style={styles.info}>{children}</Text>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Brand.black },
  scroll: { flexGrow: 1, paddingHorizontal: Bosluk.b24, paddingTop: Bosluk.b16, paddingBottom: Bosluk.b24, gap: Bosluk.b6 },
  geri: { alignSelf: 'flex-start', paddingVertical: Bosluk.b8, marginBottom: Bosluk.b8 },
  geriYazi: { color: Brand.muted, fontSize: Yazi.vurgu, fontWeight: '600' },
  logo: { marginBottom: Bosluk.b12 },
  title: { fontFamily: 'Anton', fontSize: Yazi.baslik, lineHeight: YaziSatir.baslik, letterSpacing: 0.3, color: Brand.cream },
  subtitle: { fontSize: Yazi.vurgu, color: Brand.muted, marginBottom: Bosluk.b8 },
  body: { flexGrow: 1, gap: Bosluk.b16, marginTop: Bosluk.b16 },
  label: { color: Brand.muted, fontSize: Yazi.govde, fontWeight: '600' },
  frame: { gap: Bosluk.b16 },
  altBaglanti: { alignSelf: 'center', paddingVertical: Bosluk.b12, marginTop: 'auto' },
  altSoru: { color: Brand.muted, fontSize: Yazi.govde },
  altEylem: { color: Brand.yellow, fontWeight: '700' },
  sagBaglanti: { alignSelf: 'flex-end', marginTop: -Bosluk.b6 },
  sagBaglantiYazi: { color: Brand.yellow, fontSize: Yazi.govde, fontWeight: '600' },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Brand.panel,
    borderColor: Brand.border,
    borderWidth: 1.5,
    minHeight: 52,
    borderRadius: Kose.k12,
  },
  inputBoxFocused: { borderColor: Brand.yellow },
  inputBoxError: { borderColor: Brand.error },
  fieldError: { color: Brand.error, fontSize: Yazi.govde },
  fieldHint: { color: Brand.muted, fontSize: Yazi.govde },
  input: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: Bosluk.b16,
    paddingVertical: Bosluk.b14,
    fontSize: Yazi.vurgu,
    color: Brand.cream,
  },
  eye: { paddingHorizontal: Bosluk.b14, paddingVertical: Bosluk.b12 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, marginVertical: Bosluk.b4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: Brand.border },
  dividerText: { color: Renk.textFaint, fontSize: Yazi.kucuk },
  social: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b10,
    minHeight: 56,
    borderRadius: Kose.k12,
    borderWidth: 1.5,
    borderColor: Brand.border,
    backgroundColor: Brand.panel,
  },
  socialLabel: { color: Brand.cream, fontSize: Yazi.vurgu, fontWeight: '700' },
  error: { color: Brand.error, fontSize: Yazi.govde },
  info: { color: Brand.muted, fontSize: Yazi.govde },
});
