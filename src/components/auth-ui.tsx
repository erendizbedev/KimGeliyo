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
  useWindowDimensions,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useKlavyeAcik, useKlavyeKaydirma } from '@/hooks/use-klavye';
import { Icon } from '@/components/kimgeliyo/icon';
import type { IconName } from '@/components/kimgeliyo/icon-data';
import { AuroraArkaPlan, CizgiDugme, EtkinlikIkonu, GradyanDugme, LogoYazi, YuvarlakIkonDugme } from '@/components/sevdigim';
import type { SocialProvider } from '@/lib/auth-service';
import { Yazi } from '@/constants/yazi';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Ikon, Kose, SAYFA_KENAR } from '@/constants/olcu';
import { ETKIN_OLCEK, olcekli } from '@/lib/arayuz-olcegi';

/** Bu yükseklikten (dp) kısa ekranda dekor başlığın üstüne değil yanına konur. */
const UZUN_EKRAN = 700;

/**
 * Giriş / üye ol / şifre ekranlarının ortak iskeleti (Sevdiğim Tasarım 44 dili): aurora zemin, iç sayfalarla aynı üst çubuk
 * (64 yükseklik, solda yuvarlak geri, tam ortada logo), solda başlık ve sağında tek dekor (`sus`), altında form.
 * `alt`: formun hemen altındaki eylemler (gradyan düğme, alt bağlantı); klavye açılınca da formla birlikte görünür.
 * `ortali`: az alanlı ekranlar (Giriş yap, Şifremi unuttum). Dekor başlığın üstünde, ortada; boşluk üst ve alta paylaşılır.
 *   Kısa ekranda dekor yine başlığın sağındadır; klavye açılınca çizilmez, düğme klavyenin üstünde kalır.
 */
export function AuthScreen({
  title,
  subtitle,
  onGeri,
  sus,
  alt,
  ortali,
  children,
}: PropsWithChildren<{ title: string; subtitle?: string; onGeri?: () => void; sus?: ReactNode; alt?: ReactNode; ortali?: boolean }>) {
  const insets = useSafeAreaInsets();
  const klavyeAcik = useKlavyeAcik();
  const { height } = useWindowDimensions();
  const susUstte = !!ortali && height >= UZUN_EKRAN;
  // Klavye açılınca odaktaki kutu klavyenin üstüne kaysın.
  const { ref: kaydirmaRef, onScroll, scrollEventThrottle } = useKlavyeKaydirma();
  return (
    <KeyboardAvoidingView style={[styles.safe, { paddingTop: insets.top }]} behavior="padding">
      <AuroraArkaPlan />
      <View style={styles.ust}>
        <View style={styles.ustLogo} pointerEvents="none">
          <LogoYazi boyut={Yazi.sayfa + 2} />
        </View>
        {onGeri ? <YuvarlakIkonDugme testID="auth-geri" onPress={onGeri} etiket="Geri" ikon="chevron-left" /> : null}
      </View>
      <ScrollView
        ref={kaydirmaRef}
        onScroll={onScroll}
        scrollEventThrottle={scrollEventThrottle}
        style={{ flex: 1 }}
        contentContainerStyle={[styles.icerik, { paddingBottom: (klavyeAcik ? 0 : insets.bottom) + Bosluk.b16 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {ortali ? <View style={styles.boslukUst} /> : null}
        <View style={susUstte ? styles.kahramanUst : styles.kahraman}>
          {susUstte && sus && !klavyeAcik ? <View pointerEvents="none">{sus}</View> : null}
          <View style={susUstte ? styles.basliklarUst : styles.basliklar}>
            <Text style={[styles.title, susUstte && styles.ortaYazi]} maxFontSizeMultiplier={1.15} accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? (
              <Text style={[styles.subtitle, susUstte && styles.ortaYazi]} maxFontSizeMultiplier={1.3}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {!susUstte && sus && !klavyeAcik ? <View pointerEvents="none">{sus}</View> : null}
        </View>
        <View style={styles.body}>{children}</View>
        {alt ? <View style={styles.alt}>{alt}</View> : null}
        {ortali ? <View style={styles.boslukAlt} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Başlığın sağındaki tek dekor: lavanta haleli yuvarlak içinde pastel ikon (anahtar, telefon…). */
export function AuthSus({ ikon, boyut = 88 }: { ikon: IconName; boyut?: number }) {
  const b = boyut * ETKIN_OLCEK;
  return (
    <View
      style={[styles.hale, { width: b, height: b, borderRadius: b / 2 }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View style={[styles.hale2, { width: b * 0.66, height: b * 0.66, borderRadius: b * 0.33 }]}>
        <Icon name={ikon} size={Ikon.dev * ETKIN_OLCEK} color={Brand.lavanta} />
      </View>
    </View>
  );
}

/** Yelpazedeki üç ikonun boyu, eğimi ve aşağı kayması (Tasarım 44: ortadaki büyük ve önde). */
const YELPAZE = [
  { boyut: 42, aci: -13, ust: 14 },
  { boyut: 58, aci: 0, ust: 0 },
  { boyut: 42, aci: 13, ust: 14 },
] as const;

/** Karşılamadaki 3D etkinlik ikonları yelpazesinin küçüğü: Giriş yap ve Üye ol başlığının sağında durur. */
export function AuthYelpaze({ sebepler, buyuk }: { sebepler: readonly [string, string, string]; /** Başlığın üstünde ortada duran büyük boy (uzun ekran). */ buyuk?: boolean }) {
  const { height } = useWindowDimensions();
  const kat = buyuk && height >= UZUN_EKRAN ? 1.7 : 1;
  return (
    <View style={styles.yelpaze} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {YELPAZE.map((y, i) => (
        <EtkinlikIkonu
          key={sebepler[i]}
          reason={sebepler[i]}
          boyut={y.boyut * kat}
          style={[olcekli({ marginTop: y.ust * kat, marginLeft: i ? (kat > 1 ? Bosluk.b8 : -Bosluk.b6) : 0 }), { zIndex: i === 1 ? 1 : 0, transform: [{ rotate: `${y.aci}deg` }] }]}
        />
      ))}
    </View>
  );
}

/** Alanları saran yuvarlak yüzey kart (tasarım 2-5). */
export function FormKarti({ children }: PropsWithChildren) {
  return <View style={styles.formKarti}>{children}</View>;
}

/** Field'a verilecek ref türü (odak için .focus()). */
export type TextInputRef = ComponentRef<typeof TextInput>;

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
  altsiz,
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
  /** Hata yalnız çerçevede ve ekran okuyucuda; yazısını ekran kendisi gösterir (yan yana dar alanlar). */
  altsiz?: boolean;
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
            <Icon name={ikon} size={Ikon.orta * ETKIN_OLCEK} color={focused ? Brand.yellow : Brand.textMuted} />
          </View>
        ) : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={alt || undefined}
          placeholderTextColor={Brand.textMuted}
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
      {alt && !altsiz ? (
        <Text style={error ? styles.fieldError : styles.fieldHint} accessibilityLiveRegion={error ? 'polite' : undefined}>
          {alt}
        </Text>
      ) : null}
    </View>
  );
}

function GozIkon({ acik }: { acik: boolean }) {
  return (
    <Svg width={Ikon.buyuk * ETKIN_OLCEK} height={Ikon.buyuk * ETKIN_OLCEK} viewBox="0 0 24 24" fill="none" stroke={Brand.textMuted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <Path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
      {acik ? null : <Path d="M3 3l18 18" />}
    </Svg>
  );
}

/** Alt bağlantı: gri soru + lavanta eylem, örn. "Hesabın yok mu? Üye ol". */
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
      <CizgiDugme testID="google-giris" etiket={`Google ile ${action}`} ikon={<GoogleLogo />} yukleniyor={busy === 'google'} kapali={!!busy && busy !== 'google'} onPress={() => onPress('google')} />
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

/** Ana düğme: 'solid' pastel gradyan, 'outline' çerçeve, 'text' lavanta bağlantı. */
export function PrimaryButton({
  title,
  onPress,
  loading,
  kapali,
  variant = 'solid',
  testID,
}: {
  title: string;
  testID?: string;
  kapali?: boolean;
  onPress: () => void;
  loading?: boolean;
  variant?: 'solid' | 'outline' | 'text';
}) {
  if (variant === 'solid') return <GradyanDugme testID={testID} etiket={title} yukleniyor={loading} kapali={kapali} onPress={onPress} />;
  if (variant === 'outline') return <CizgiDugme testID={testID} etiket={title} yukleniyor={loading} kapali={kapali} onPress={onPress} />;
  return (
    <Pressable
      testID={testID}
      onPress={loading ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy: !!loading }}
      hitSlop={8}
      style={styles.metinDugme}>
      {loading ? <ActivityIndicator color={Brand.lavanta} /> : <Text style={styles.metinDugmeYazi}>{title}</Text>}
    </Pressable>
  );
}

/** Formun altında, düğmenin hemen üstündeki hata kutusu (pembe zemin, ikon + yazı): klavye açıkken de gözden kaçmaz. */
export function FormHatasi({ children }: PropsWithChildren) {
  if (!children) return null;
  return (
    <View style={styles.formHatasi} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Icon name="info" size={Ikon.orta * ETKIN_OLCEK} color={Brand.danger} />
      <Text style={styles.formHatasiYazi} maxFontSizeMultiplier={1.3}>
        {children}
      </Text>
    </View>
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
  ust: { height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: SAYFA_KENAR },
  ustLogo: { position: 'absolute', top: 0, bottom: 0, left: 72, right: 72, alignItems: 'center', justifyContent: 'center' },
  icerik: { flexGrow: 1, paddingHorizontal: SAYFA_KENAR, paddingTop: Bosluk.b8 },
  alt: { marginTop: Bosluk.b16, gap: Bosluk.b4 },
  metinDugme: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  metinDugmeYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.kart, color: Brand.lavanta, textDecorationLine: 'underline' },
  kahraman: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12 },
  yelpaze: { flexDirection: 'row', alignItems: 'flex-start' },
  hale: { backgroundColor: Brand.yellowA05, borderWidth: 1, borderColor: Brand.yellowA20, alignItems: 'center', justifyContent: 'center' },
  hale2: { backgroundColor: Brand.lavantaZemin, borderWidth: 1.5, borderColor: Brand.yellowA45, alignItems: 'center', justifyContent: 'center' },
  basliklar: { flex: 1, minWidth: 0, gap: Bosluk.b4 },
  basliklarUst: { alignItems: 'center', gap: Bosluk.b4 },
  ortaYazi: { textAlign: 'center' },
  kahramanUst: { alignItems: 'center', gap: Bosluk.b16 },
  boslukUst: { flexGrow: 2 },
  boslukAlt: { flexGrow: 3 },
  title: { fontFamily: BrandFonts.bold, fontSize: Yazi.sayfaBaslik, lineHeight: 36, letterSpacing: -0.6, color: Brand.text },
  subtitle: { fontFamily: BrandFonts.body, fontSize: Yazi.metin + 1, lineHeight: 21, color: Brand.textMuted },
  body: { gap: Bosluk.b12, marginTop: Bosluk.b16 },
  formKarti: { gap: Bosluk.b12, padding: Bosluk.b16, borderRadius: Kose.k24, borderWidth: 1, borderColor: Brand.line, backgroundColor: Brand.surface },
  alanIkon: { paddingLeft: Bosluk.b16 },
  alanSag: { paddingRight: Bosluk.b14 },
  inputBoxYeni: { backgroundColor: Brand.black, minHeight: 52, borderRadius: Kose.k16 },
  inputBoxKompakt: { minHeight: 48 },
  inputYeni: { fontFamily: BrandFonts.body, paddingHorizontal: Bosluk.b12, paddingVertical: Bosluk.b12, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : null) } as object,
  inputEtiketsiz: { paddingLeft: Bosluk.b16 },
  inputKompakt: { paddingVertical: Bosluk.b10 },
  eyeKompakt: { paddingHorizontal: Bosluk.b10 },
  label: { fontFamily: BrandFonts.bodySemiBold, color: Brand.textMuted, fontSize: Yazi.metin },
  altBaglanti: { alignSelf: 'center', minHeight: 48, justifyContent: 'center', paddingHorizontal: Bosluk.b8 },
  altSoru: { fontFamily: BrandFonts.body, color: Brand.textMuted, fontSize: Yazi.kart },
  altEylem: { fontFamily: BrandFonts.bold, color: Brand.lavanta },
  sagBaglanti: { alignSelf: 'flex-end', minHeight: 34, justifyContent: 'center' },
  sagBaglantiYazi: { fontFamily: BrandFonts.bold, color: Brand.lavanta, fontSize: Yazi.metin },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Brand.surface,
    borderColor: Brand.kenarGuclu,
    borderWidth: 1.5,
    minHeight: 52,
    borderRadius: Kose.k16,
  },
  inputBoxFocused: { borderColor: Brand.yellow },
  inputBoxError: { borderColor: Brand.danger },
  fieldError: { fontFamily: BrandFonts.body, color: Brand.danger, fontSize: Yazi.metin },
  fieldHint: { fontFamily: BrandFonts.body, color: Brand.textMuted, fontSize: Yazi.metin },
  input: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: Bosluk.b16,
    paddingVertical: Bosluk.b14,
    fontFamily: BrandFonts.body,
    fontSize: Yazi.kart,
    color: Brand.text,
  },
  eye: { paddingHorizontal: Bosluk.b14, paddingVertical: Bosluk.b12 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b12, marginVertical: Bosluk.b4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: Brand.line },
  dividerText: { fontFamily: BrandFonts.body, color: Brand.textMuted, fontSize: Yazi.metin },
  formHatasi: { flexDirection: 'row', alignItems: 'center', gap: Bosluk.b10, paddingHorizontal: Bosluk.b14, paddingVertical: Bosluk.b10, borderRadius: Kose.k16, borderWidth: 1, borderColor: Brand.pinkLine, backgroundColor: Brand.dangerSoft },
  formHatasiYazi: { flex: 1, minWidth: 0, fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.metin, lineHeight: 20, color: Brand.danger },
  error: { fontFamily: BrandFonts.body, color: Brand.danger, fontSize: Yazi.metin },
  info: { fontFamily: BrandFonts.body, color: Brand.textMuted, fontSize: Yazi.metin },
});
