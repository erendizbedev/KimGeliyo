import { useState, type ComponentRef, type PropsWithChildren, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Dugme } from '@/components/ui/dugme';
import { useKlavyeAcik, useKlavyeKaydirma } from '@/hooks/use-klavye';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { LogoYazi } from '@/components/kimgeliyo/logo';
import { OlcekliAlan } from '@/components/kimgeliyo/olcekli-alan';
import { SiteYazisi } from '@/components/kimgeliyo/sayfa-ui';
import { olcekli } from '@/lib/arayuz-olcegi';
import type { SocialProvider } from '@/lib/auth-service';
import { Yazi } from '@/constants/yazi';
import { Brand as Renk, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';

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


/**
 * Giriş / kayıt / şifre ekranlarının ortak iskeleti (yeni-1 tasarımı 2-5): üstte geri oku ve logo, sağ üstte tek dekor (`sus`),
 * büyük Anton başlık ve gri alt başlık; içerik tasarım boyunda ekranı doldurur (yerel ölçek, kaydırma yok).
 * `alt`: en alta yaslanan parça (alt bağlantı, sarı düğme); altında kimgeliyo.com. Klavye açıkken ölçek donar, alan kayar.
 */
export function AuthScreen({
  title,
  subtitle,
  onGeri,
  sus,
  alt,
  susUstte,
  children,
}: PropsWithChildren<{ title: string; subtitle?: string; onGeri?: () => void; sus?: ReactNode; alt?: ReactNode; /** Dekor başlığın üstünde ortada (Telefonla giriş). */ susUstte?: boolean }>) {
  const insets = useSafeAreaInsets();
  const klavyeAcik = useKlavyeAcik();
  // Klavye açılınca odaktaki kutu klavyenin üstüne kaysın.
  const { ref: kaydirmaRef, onScroll, scrollEventThrottle } = useKlavyeKaydirma();
  return (
    <KeyboardAvoidingView style={[styles.safe, { paddingTop: insets.top }]} behavior="padding">
      <ScrollView
        ref={kaydirmaRef}
        onScroll={onScroll}
        scrollEventThrottle={scrollEventThrottle}
        scrollEnabled={klavyeAcik}
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <OlcekliAlan
          dondur={klavyeAcik}
          icerikStili={olcekli({ paddingHorizontal: Bosluk.b24, paddingTop: Bosluk.b12 })}
          alt={
            <>
              {alt}
              <SiteYazisi />
            </>
          }
          altStili={olcekli({ paddingHorizontal: Bosluk.b24, gap: Bosluk.b12 })}
          altBosluk={(klavyeAcik ? 0 : insets.bottom) + 10}>
          <View style={styles.ust}>
            {onGeri ? (
              <Pressable onPress={onGeri} accessibilityRole="button" accessibilityLabel="Geri" hitSlop={8} style={styles.geri}>
                <Icon name="chevron-left" size={26} color={Brand.cream} />
              </Pressable>
            ) : null}
            <View accessibilityRole="header" accessibilityLabel="KimGeliyo?">
              <LogoYazi yukseklik={26} />
            </View>
          </View>
          <View style={[styles.kahraman, susUstte && styles.kahramanUst]}>
            {sus ? <View style={susUstte ? styles.susUst : styles.sus} pointerEvents="none">{sus}</View> : null}
            <Text style={[styles.title, susUstte && styles.titleGenis]} maxFontSizeMultiplier={1.15} accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          <View style={styles.body}>{children}</View>
        </OlcekliAlan>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Başlığın sağındaki tek dekor: sarı haleli yuvarlak içinde ikon (zil, anahtar…). */
export function AuthSus({ ikon, boyut = 132 }: { ikon: IconName; boyut?: number }) {
  return (
    <View style={[styles.hale, { width: boyut, height: boyut, borderRadius: boyut / 2 }]}>
      <View style={[styles.hale2, { width: boyut * 0.62, height: boyut * 0.62, borderRadius: boyut * 0.31 }]}>
        <Icon name={ikon} size={Math.round(boyut * 0.36)} color={Brand.yellow} />
      </View>
    </View>
  );
}

/** Alanları saran yuvarlak yüzey kart (tasarım 2-5). */
export function FormKarti({ children }: PropsWithChildren) {
  return <View style={styles.formKarti}>{children}</View>;
}

/** Sarı düğmenin sağındaki koyu yuvarlak ok (tasarım 2-5). */
export function DugmeOku() {
  return (
    <View style={styles.ok}>
      <Icon name="arrow-right" size={18} color={Brand.yellow} />
    </View>
  );
}

/** "veya" ayırıcı çizgisi. */
export function VeyaCizgisi() {
  return (
    <View style={styles.dividerRow}>
      <View style={styles.dividerLine} />
      <Text style={styles.dividerText}>veya</Text>
      <View style={styles.dividerLine} />
    </View>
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
  ikon,
  sag,
  kompakt,
  etiketsiz,
  ...props
}: TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  ref?: Ref<TextInputRef>;
  /** Yeni-1: soldaki ikon; verilirse etiket yazılmaz (yer tutucu etiket olur, ekran okuyucu yine etiketi okur). */
  ikon?: IconName;
  /** Alanın sağındaki küçük ek (ör. "uygun" tiki). */
  sag?: ReactNode;
  /** 48 dp alçak alan (Kayıt ekranı). */
  kompakt?: boolean;
  /** İkonsuz ama etiketi yazılmayan yeni-1 alanı (etiket yer tutucuda). */
  etiketsiz?: boolean;
}) {
  const yeni = !!ikon || !!etiketsiz;
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  const isPassword = !!secureTextEntry;
  const alt = error || hint;
  return (
    <View style={{ gap: Bosluk.b6, flexShrink: 1 }}>
      {yeni ? null : <Text style={styles.label}>{label}</Text>}
      <View style={[styles.inputBox, yeni && styles.inputBoxYeni, kompakt && styles.inputBoxKompakt, focused && styles.inputBoxFocused, !!error && styles.inputBoxError]}>
        {ikon ? (
          <View style={styles.alanIkon}>
            <Icon name={ikon} size={20} color={focused ? Brand.yellow : Brand.muted} />
          </View>
        ) : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={alt || undefined}
          placeholderTextColor={Brand.muted}
          placeholder={props.placeholder ?? (yeni ? label : undefined)}
          style={[styles.input, yeni && styles.inputYeni, etiketsiz && !ikon && styles.inputEtiketsiz, kompakt && styles.inputKompakt, style]}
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
            style={[styles.eye, kompakt && styles.eyeKompakt]}>
            <GozIkon acik={!hidden} />
          </Pressable>
        ) : null}
        {sag ? <View style={styles.alanSag}>{sag}</View> : null}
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
  ok,
}: {
  title: string;
  testID?: string;
  /** Sağda koyu yuvarlak ok (yeni-1 tasarımı). */
  ok?: boolean;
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
      sagIkon={ok ? <DugmeOku /> : undefined}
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
  ust: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, height: 48 },
  geri: { width: 40, height: 48, alignItems: 'flex-start', justifyContent: 'center' },
  kahraman: { minHeight: 150, justifyContent: 'flex-end', paddingTop: Bosluk.b16 },
  sus: { position: 'absolute', right: -Bosluk.b8, top: 0 },
  kahramanUst: { minHeight: 0, paddingTop: 0 },
  susUst: { alignSelf: 'center', marginBottom: Bosluk.b8 },
  titleGenis: { maxWidth: '100%' },
  hale: { backgroundColor: Renk.yellowA05, borderWidth: 1, borderColor: Renk.yellowA20, alignItems: 'center', justifyContent: 'center' },
  hale2: { backgroundColor: Renk.surfaceRaised, borderWidth: 1.5, borderColor: Renk.yellowA35, alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 28px 4px ${Renk.yellowA20}` },
  title: { fontFamily: 'Anton', fontSize: Yazi.dev, lineHeight: 48, letterSpacing: 0.3, color: Brand.cream, maxWidth: 230 },
  subtitle: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, color: Brand.muted, marginTop: Bosluk.b4 },
  body: { gap: Bosluk.b16, marginTop: Bosluk.b20 },
  formKarti: { gap: Bosluk.b12, padding: Bosluk.b16, borderRadius: Kose.k20, borderWidth: 1.5, borderColor: Brand.border, backgroundColor: Brand.panel },
  ok: { width: 34, height: 34, borderRadius: 17, backgroundColor: Brand.black, alignItems: 'center', justifyContent: 'center', position: 'absolute', right: Bosluk.b12 },
  alanIkon: { paddingLeft: Bosluk.b16 },
  alanSag: { paddingRight: Bosluk.b14 },
  inputBoxYeni: { backgroundColor: Brand.black, minHeight: 52, borderRadius: Kose.k16 },
  inputBoxKompakt: { minHeight: 48 },
  inputYeni: { fontFamily: BrandFonts.body, paddingHorizontal: Bosluk.b12, paddingVertical: Bosluk.b12, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : null) } as object,
  inputEtiketsiz: { paddingLeft: Bosluk.b16 },
  inputKompakt: { paddingVertical: Bosluk.b10 },
  eyeKompakt: { paddingHorizontal: Bosluk.b10 },
  label: { color: Brand.muted, fontSize: Yazi.metin, fontWeight: '600' },
  frame: { gap: Bosluk.b16 },
  altBaglanti: { alignSelf: 'center', paddingVertical: Bosluk.b12, marginTop: 'auto' },
  altSoru: { color: Brand.muted, fontSize: Yazi.metin },
  altEylem: { color: Brand.cream, fontWeight: '700' },
  sagBaglanti: { alignSelf: 'flex-end', marginTop: -Bosluk.b6 },
  sagBaglantiYazi: { color: Brand.yellow, fontSize: Yazi.metin, fontWeight: '600' },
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
  fieldError: { color: Brand.error, fontSize: Yazi.metin },
  fieldHint: { color: Brand.muted, fontSize: Yazi.metin },
  input: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: Bosluk.b16,
    paddingVertical: Bosluk.b14,
    fontSize: Yazi.kart,
    color: Brand.cream,
  },
  eye: { paddingHorizontal: Bosluk.b14, paddingVertical: Bosluk.b12 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, marginVertical: Bosluk.b4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: Brand.border },
  dividerText: { color: Renk.textFaint, fontSize: Yazi.metin - 1 },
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
  socialLabel: { color: Brand.cream, fontSize: Yazi.kart, fontWeight: '700' },
  error: { color: Brand.error, fontSize: Yazi.metin },
  info: { color: Brand.muted, fontSize: Yazi.metin },
});
