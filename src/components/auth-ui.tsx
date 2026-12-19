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

import { useKlavyeAcik, useKlavyeKaydirma } from '@/hooks/use-klavye';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { AuroraArkaPlan, CizgiDugme, GradyanDugme, LogoYazi, YuvarlakIkonDugme } from '@/components/sevdigim';
import type { SocialProvider } from '@/lib/auth-service';
import { Yazi } from '@/constants/yazi';
import { Brand as Renk, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';

/** Giriş ekranlarının renk kısayolları. Okunduğu anda markadan gelir: yüksek kontrast açılınca güncel değer döner. */
export const Brand = {
  get black() {
    return Renk.black;
  },
  get panel() {
    return Renk.surface;
  },
  get border() {
    return Renk.line;
  },
  /** Giriş kutusu ve ikincil düğme kenarı: zeminde ≥3:1 (WCAG 1.4.11). */
  get kenar() {
    return Renk.kenarGuclu;
  },
  get yellow() {
    return Renk.yellow;
  },
  get yellowDark() {
    return Renk.yellowDark;
  },
  get cream() {
    return Renk.text;
  },
  get muted() {
    return Renk.textMuted;
  },
  get error() {
    return Renk.danger;
  },
  display: BrandFonts.bold,
};


/**
 * Giriş / kayıt / şifre ekranlarının ortak iskeleti (Sevdiğim Tasarım 44 dili): aurora zemin, yuvarlak geri düğmesi ve ortada logo,
 * sağ üstte tek dekor (`sus`), Inter Bold büyük başlık ve gri alt başlık. İçerik kayar (küçültme yok).
 * `alt`: en alta yaslanan parça (alt bağlantı, gradyan düğme); altında kimgeliyo.com.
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
      <AuroraArkaPlan />
      <View style={styles.ust}>
        {onGeri ? <YuvarlakIkonDugme testID="auth-geri" onPress={onGeri} etiket="Geri" ikon="chevron-left" /> : <View style={styles.ustBos} />}
        <View style={styles.ustLogo}>
          <LogoYazi boyut={24} />
        </View>
        <View style={styles.ustBos} />
      </View>
      <ScrollView
        ref={kaydirmaRef}
        onScroll={onScroll}
        scrollEventThrottle={scrollEventThrottle}
        style={{ flex: 1 }}
        contentContainerStyle={[styles.icerik, { paddingBottom: (klavyeAcik ? 0 : insets.bottom) + Bosluk.b16 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.kahraman, susUstte && styles.kahramanUst]}>
          {sus ? <View style={susUstte ? styles.susUst : styles.sus} pointerEvents="none">{sus}</View> : null}
          <Text style={[styles.title, susUstte && styles.titleGenis]} maxFontSizeMultiplier={1.15} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        <View style={styles.body}>{children}</View>
        <View style={styles.alt}>
          {alt}
          <Text style={styles.site} accessibilityElementsHidden importantForAccessibility="no">
            kimgeliyo.com
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Başlığın sağındaki tek dekor: lavanta haleli yuvarlak içinde pastel ikon (zil, anahtar…). */
export function AuthSus({ ikon, boyut = 132 }: { ikon: IconName; boyut?: number }) {
  return (
    <View
      style={[styles.hale, { width: boyut, height: boyut, borderRadius: boyut / 2 }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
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

/** Düğmenin sağındaki koyu yuvarlak ok (eski düzenler için). */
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
    <View style={styles.dividerRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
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
          <View style={styles.alanIkon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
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

/** Alt bağlantı: gri soru + lavanta eylem, örn. "Hesabın yok mu? Kayıt ol". */
export function AltBaglanti({ soru, eylem, onPress, testID }: { soru: string; eylem: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="link" accessibilityLabel={`${soru} ${eylem}`} hitSlop={8} style={styles.altBaglanti}>
      <Text style={styles.altSoru}>
        {soru} <Text style={styles.altEylem}>{eylem}</Text>
      </Text>
    </Pressable>
  );
}

/** Sağa yaslı küçük lavanta altı çizili bağlantı, örn. "Şifremi unuttum". */
export function SagBaglanti({ title, onPress, testID }: { title: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="link" accessibilityLabel={title} hitSlop={10} style={styles.sagBaglanti}>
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
      <View style={styles.dividerRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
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

/** Ana düğme: 'solid' pastel gradyan, 'outline' çerçeve, 'text' lavanta bağlantı. `ok` eski düzenden kaldı, yeni görünümde çizilmez. */
export function PrimaryButton({
  title,
  onPress,
  loading,
  variant = 'solid',
  testID,
}: {
  title: string;
  testID?: string;
  ok?: boolean;
  onPress: () => void;
  loading?: boolean;
  variant?: 'solid' | 'outline' | 'text';
}) {
  if (variant === 'solid') return <GradyanDugme testID={testID} etiket={title} yukleniyor={loading} onPress={onPress} />;
  if (variant === 'outline') return <CizgiDugme testID={testID} etiket={title} yukleniyor={loading} onPress={onPress} />;
  return (
    <Pressable
      testID={testID}
      onPress={loading ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy: !!loading }}
      hitSlop={8}
      style={styles.metinDugme}>
      {loading ? <ActivityIndicator color={Renk.lavanta} /> : <Text style={styles.metinDugmeYazi}>{title}</Text>}
    </Pressable>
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
  ust: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b8, height: 68, paddingHorizontal: Bosluk.b16 },
  ustBos: { width: 48 },
  ustLogo: { flex: 1, alignItems: 'center' },
  icerik: { flexGrow: 1, paddingHorizontal: Bosluk.b24, paddingTop: Bosluk.b4 },
  alt: { marginTop: 'auto', paddingTop: Bosluk.b20, gap: Bosluk.b12 },
  site: { alignSelf: 'center', fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, color: Renk.textMuted, marginTop: Bosluk.b4 },
  metinDugme: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  metinDugmeYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Renk.lavanta, textDecorationLine: 'underline' },
  kahraman: { minHeight: 140, justifyContent: 'flex-end', paddingTop: Bosluk.b16 },
  sus: { position: 'absolute', right: -Bosluk.b8, top: 0 },
  kahramanUst: { minHeight: 0, paddingTop: 0 },
  susUst: { alignSelf: 'center', marginBottom: Bosluk.b8 },
  titleGenis: { maxWidth: '100%' },
  hale: { backgroundColor: Renk.yellowA05, borderWidth: 1, borderColor: Renk.yellowA20, alignItems: 'center', justifyContent: 'center' },
  hale2: { backgroundColor: Renk.lavantaZemin, borderWidth: 1.5, borderColor: Renk.yellowA45, alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 28px 4px ${Renk.parilti}` },
  title: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfaBaslik, lineHeight: 44, letterSpacing: -0.6, color: Brand.cream, maxWidth: 230 },
  subtitle: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.muted, marginTop: Bosluk.b6 },
  body: { gap: Bosluk.b16, marginTop: Bosluk.b20 },
  formKarti: { gap: Bosluk.b12, padding: Bosluk.b16, borderRadius: Kose.k24, borderWidth: 1, borderColor: Brand.border, backgroundColor: Brand.panel },
  ok: { width: 34, height: 34, borderRadius: 17, backgroundColor: Brand.black, alignItems: 'center', justifyContent: 'center', position: 'absolute', right: Bosluk.b12 },
  alanIkon: { paddingLeft: Bosluk.b16 },
  alanSag: { paddingRight: Bosluk.b14 },
  inputBoxYeni: { backgroundColor: Brand.black, minHeight: 52, borderRadius: Kose.k16 },
  inputBoxKompakt: { minHeight: 48 },
  inputYeni: { fontFamily: BrandFonts.body, paddingHorizontal: Bosluk.b12, paddingVertical: Bosluk.b12, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : null) } as object,
  inputEtiketsiz: { paddingLeft: Bosluk.b16 },
  inputKompakt: { paddingVertical: Bosluk.b10 },
  eyeKompakt: { paddingHorizontal: Bosluk.b10 },
  label: { fontFamily: BrandFonts.bodySemiBold, color: Brand.muted, fontSize: Yazi.metin },
  frame: { gap: Bosluk.b16 },
  altBaglanti: { alignSelf: 'center', paddingVertical: Bosluk.b12, marginTop: 'auto' },
  altSoru: { fontFamily: BrandFonts.body, color: Brand.muted, fontSize: Yazi.kart },
  altEylem: { fontFamily: BrandFonts.bold, color: Renk.lavanta },
  sagBaglanti: { alignSelf: 'flex-end', marginTop: -Bosluk.b4, minHeight: 40, justifyContent: 'center' },
  sagBaglantiYazi: { fontFamily: BrandFonts.bold, color: Renk.lavanta, fontSize: Yazi.metin + 1, textDecorationLine: 'underline' },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Brand.panel,
    borderColor: Brand.kenar,
    borderWidth: 1.5,
    minHeight: 52,
    borderRadius: Kose.k16,
  },
  inputBoxFocused: { borderColor: Brand.yellow },
  inputBoxError: { borderColor: Brand.error },
  fieldError: { fontFamily: BrandFonts.body, color: Brand.error, fontSize: Yazi.metin },
  fieldHint: { fontFamily: BrandFonts.body, color: Brand.muted, fontSize: Yazi.metin },
  input: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: Bosluk.b16,
    paddingVertical: Bosluk.b14,
    fontFamily: BrandFonts.body,
    fontSize: Yazi.kart,
    color: Brand.cream,
  },
  eye: { paddingHorizontal: Bosluk.b14, paddingVertical: Bosluk.b12 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, marginVertical: Bosluk.b4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: Brand.border },
  dividerText: { fontFamily: BrandFonts.body, color: Renk.textMuted, fontSize: Yazi.metin },
  social: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b10,
    minHeight: 56,
    borderRadius: Kose.k12,
    borderWidth: 1.5,
    borderColor: Brand.kenar,
    backgroundColor: Brand.panel,
  },
  socialLabel: { fontFamily: BrandFonts.bold, color: Brand.cream, fontSize: Yazi.kart },
  error: { fontFamily: BrandFonts.body, color: Brand.error, fontSize: Yazi.metin },
  info: { fontFamily: BrandFonts.body, color: Brand.muted, fontSize: Yazi.metin },
});
