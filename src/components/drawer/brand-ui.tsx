import { Image } from 'expo-image';
import { router, useFocusEffect, useRoute } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type TextStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDrawer } from '@/components/drawer/drawer-menu';
import { OlcekliAlan } from '@/components/kimgeliyo/olcekli-alan';
import { useAltMenuBoslugu, useListeAltBoslugu } from '@/components/kimgeliyo/yuzen-menu';
import { AuroraArkaPlan, LogoYazi, YuvarlakIkonDugme } from '@/components/sevdigim';
import { Dugme, DugmeRenk, IkonDugme } from '@/components/ui/dugme';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { SONA_YAKIN_PX, SonaYakinContext, type SonaYakinDinleyici } from '@/hooks/use-artimli-liste';
import { useKlavyeAcik, useKlavyeKaydirma } from '@/hooks/use-klavye';
import { olcekli } from '@/lib/arayuz-olcegi';
import { useFollow } from '@/lib/follow-context';
import { goBackOrHome, handleHardwareBack, isHomeRoute } from '@/lib/navigation';
import { Bosluk, Kose } from '@/constants/olcu';

/**
 * Sabit üst çubuk (Sevdiğim Tasarım; iyileştirme Madde 6). Kaydırılan içeriğin dışında, her sayfada aynı yerde ve aynı ölçüde.
 * - Ana sekmeler: solda "KimGeliyo?" logo yazısı; sağda `right` (varsa), bildirim zili (okunmamışsa pembe nokta), menü.
 * - İç sayfalar: solda yuvarlak geri, ortada logo, sağda `right` (sayfanın eylemi; yoksa boş yer, logo ortada kalır).
 * `zil`: zil düğmesi; sekmelerde varsayılan açık, iç sayfalarda kapalı.
 * Geri tuşu: geçmiş varsa bir önceki sayfa, yoksa ana ekran. Android geri tuşu da aynı kurala uyar.
 * `back` verilmezse ana ekran olup olmadığına bakılarak kendiliğinden seçilir.
 */
export function AppHeader({ right, back, zil }: { right?: ReactNode; back?: boolean; zil?: boolean }) {
  const { open } = useDrawer();
  const { unread } = useFollow();
  // Ekranın kendi rotası: arkada bekleyen ana ekran da doğru çizilir.
  const route = useRoute();
  const showBack = back ?? !isHomeRoute(route.name);
  // Bildirimler alt menüde (6 öğe, Fambo 19 Ara); üst çubukta zil yalnız istenirse.
  const zilGoster = zil ?? false;

  // Sistem geri tuşu: iç sayfa linkle doğrudan açıldıysa uygulamadan çıkmak yerine ana ekrana dön.
  useFocusEffect(
    useCallback(() => {
      if (!showBack) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => handleHardwareBack(false, router));
      return () => sub.remove();
    }, [showBack]),
  );

  const zilBtn = zilGoster ? (
    <YuvarlakIkonDugme
      testID="ust-bildirimler"
      onPress={() => router.push('/bildirimler')}
      etiket={unread > 0 ? `Bildirimler, ${unread} okunmamış` : 'Bildirimler'}
      ikon="bell"
      nokta={unread}
    />
  ) : null;

  if (!showBack)
    return (
      <View style={styles.bar}>
        <View style={styles.logoSol}>
          <LogoYazi boyut={LOGO_BOYU} />
        </View>
        {right}
        {zilBtn}
        <YuvarlakIkonDugme
          testID="menu-ac"
          onPress={open}
          etiket="Menüyü aç"
          ikon={
            <Image
              source={require('@/assets/images/menu-icons/menu.png')}
              style={olcekli({ width: 22, height: 22 })}
              tintColor={Brand.text}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          }
        />
      </View>
    );

  return (
    <View style={styles.bar}>
      <View style={styles.logoOrta} pointerEvents="none">
        <LogoYazi boyut={LOGO_BOYU} />
      </View>
      <YuvarlakIkonDugme testID="geri" onPress={() => goBackOrHome(router)} etiket="Geri" ikon="chevron-left" />
      <View style={styles.bosluk} />
      {right}
      {zilBtn}
    </View>
  );
}

/** Üst çubuktaki logo yazısının boyu (Inter Bold). */
const LOGO_BOYU = Yazi.sayfa + 2;

/** Üst çubuk zil düğmesi, Kapı stili (Fambo 18 Ara): gri yuvarlak, açık ikon; `badge` > 0 ise sağ üstte yeni bildirim noktası (sayıyla). */
export function IconButton({
  icon,
  label,
  onPress,
  badge,
  testID,
}: {
  icon: number;
  label: string;
  onPress?: () => void;
  badge?: number;
  testID?: string;
}) {
  const count = badge && badge > 0 ? badge : 0;
  return (
    <IkonDugme
      testID={testID}
      noktaTestID={testID ? `${testID}-rozet` : undefined}
      etiket={count ? `${label}, ${count} okunmamış` : label}
      onPress={onPress}
      nokta={count}
      ikon={<Image source={icon} style={{ width: 22, height: 22 }} tintColor={Brand.text} />}
    />
  );
}

/** Sayfa iskeleti: güvenli alan + başlık + kaydırılabilir içerik. */
/** `bareFooter`: alt şerit kendi arka planını ve güvenli alan boşluğunu çizer (ör. ana ekranın alt menüsü). */
/** `onRefresh`: verilirse aşağı çekince yenilenir (sarı halka); verilmezse sayfa eskisi gibi. */
export function Screen({
  header,
  children,
  footer,
  bareFooter,
  onRefresh,
  sigdir,
}: {
  header: ReactNode;
  /** Yerel ölçek (yeni-1): içerik ekranı doldurur, kaydırma yok; footer alana dahil (bkz. OlcekliAlan). */
  sigdir?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  bareFooter?: boolean;
  onRefresh?: () => Promise<unknown> | void;
}) {
  const insets = useSafeAreaInsets();
  const [yenileniyor, setYenileniyor] = useState(false);
  const acik = useRef(true);
  useEffect(
    () => () => {
      acik.current = false;
    },
    [],
  );
  const yenile = useCallback(async () => {
    if (!onRefresh) return;
    setYenileniyor(true);
    try {
      await onRefresh();
    } catch {
      // Hata durumu ekranın kendi "Tekrar dene" kutusunda görünür.
    } finally {
      if (acik.current) setYenileniyor(false);
    }
  }, [onRefresh]);
  const altMenu = useAltMenuBoslugu();
  // Alt boşluk: sekmede menü + güvenli alan + "+" taşması + pay (son satır menünün altında kalmaz).
  const listeAlt = useListeAltBoslugu();
  const klavyeAcik = useKlavyeAcik();
  const [dinleyiciler] = useState(() => new Set<SonaYakinDinleyici>());
  const [abone] = useState(() => (fn: SonaYakinDinleyici) => {
    dinleyiciler.add(fn);
    return () => {
      dinleyiciler.delete(fn);
    };
  });
  // Uzun listeler (useArtimliListe) sona yaklaşınca bir parça daha çizer; içerik büyüyene dek yeniden sorulmaz.
  const olcu = useRef({ y: 0, alan: 0, icerik: 0, bekliyor: false });
  const sonaYakinMi = useCallback(() => {
    const o = olcu.current;
    if (o.bekliyor || !o.alan || !dinleyiciler.size || o.y + o.alan < o.icerik - SONA_YAKIN_PX) return;
    o.bekliyor = true;
    dinleyiciler.forEach((fn) => fn());
  }, [dinleyiciler]);
  const kaydirildi = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      olcu.current.y = e.nativeEvent.contentOffset.y;
      olcu.current.alan = e.nativeEvent.layoutMeasurement.height;
      sonaYakinMi();
    },
    [sonaYakinMi],
  );
  const { ref, onScroll, scrollEventThrottle } = useKlavyeKaydirma({ onScroll: kaydirildi });
  // Klavye açılınca alan daralır (alt şerit de klavyenin üstüne çıkar), odaktaki kutu görünür alana kayar.
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: Brand.black, paddingTop: insets.top }}>
      <AuroraArkaPlan />
      {header}
      {sigdir ? (
        <ScrollView
          ref={ref}
          onScroll={onScroll}
          scrollEventThrottle={scrollEventThrottle}
          scrollEnabled={klavyeAcik}
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <OlcekliAlan
            dondur={klavyeAcik}
            icerikStili={olcekli({ paddingHorizontal: Bosluk.b20, paddingTop: Bosluk.b8 })}
            alt={footer}
            altStili={olcekli({ paddingHorizontal: Bosluk.b20, paddingTop: Bosluk.b12 })}
            altBosluk={altMenu ? listeAlt : (klavyeAcik ? 0 : insets.bottom) + 14}>
            <SonaYakinContext value={abone}>{children}</SonaYakinContext>
          </OlcekliAlan>
        </ScrollView>
      ) : (
        <ScrollView
        ref={ref}
        onScroll={onScroll}
        scrollEventThrottle={scrollEventThrottle}
        onLayout={(e) => {
          olcu.current.alan = e.nativeEvent.layout.height;
          sonaYakinMi();
        }}
        onContentSizeChange={(_w, h) => {
          olcu.current.icerik = h;
          olcu.current.bekliyor = false;
          sonaYakinMi();
        }}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: Bosluk.b20, paddingTop: Bosluk.b8, paddingBottom: footer ? 20 : listeAlt }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={yenileniyor}
              onRefresh={yenile}
              tintColor={Brand.yellow}
              colors={[Brand.yellow]}
              progressBackgroundColor={Brand.surface}
            />
          ) : undefined
        }>
        <SonaYakinContext value={abone}>{children}</SonaYakinContext>
        </ScrollView>
      )}
      {/* Alt buton sabit şeritte: listenin üstüne binmez. */}
      {footer && !sigdir ? bareFooter ? footer : <View style={[styles.footer, { paddingBottom: (klavyeAcik ? 0 : insets.bottom) + 14 }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

/** Marka başlığı (Bricolage Grotesque). Kapı Girişi stili: iki satır da beyaz. */
export function H1({ children, accent, compact, sari, ikiSatir }: { children: ReactNode; accent?: string; compact?: boolean; /** Vurgu satırı sarı (yeni-1 tasarımı). */ sari?: boolean; /** Başlık iki satıra sığsın diye biraz küçük (Premium, yeni-1). */ ikiSatir?: boolean }) {
  return (
    <Text style={[styles.h1, compact && styles.h1Compact, ikiSatir && styles.h1IkiSatir]} accessibilityRole="header" maxFontSizeMultiplier={1.15}>
      {children}
      {accent ? (
        <>
          {'\n'}
          <Text style={{ color: sari ? Brand.yellow : Brand.text }}>{accent}</Text>
        </>
      ) : null}
    </Text>
  );
}

export function H2({ children }: { children: ReactNode }) {
  return (
    <Text style={styles.h2} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Body({ children, style, lead }: { children: ReactNode; style?: TextStyle; lead?: boolean }) {
  return (
    <Text style={[lead ? styles.lead : styles.body, style ? olcekli(style as Record<string, unknown>) : null]} maxFontSizeMultiplier={1.3}>
      {children}
    </Text>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function PrimaryButton({
  label,
  icon,
  onPress,
  disabled,
  compact,
  trailing,
}: {
  label: string;
  icon?: number;
  onPress?: () => void;
  disabled?: boolean;
  /** Daha alçak buton, yazı büyümesi sınırlı. */
  compact?: boolean;
  /** Yazının sağında gösterilecek öğe (ör. ok). */
  trailing?: ReactNode;
}) {
  return (
    <Dugme
      etiket={label}
      onPress={onPress}
      kapali={disabled}
      yukseklik={compact ? 52 : 56}
      maxFontSizeMultiplier={compact ? 1.15 : 1.3}
      ikon={icon ? <Image source={icon} style={{ width: 22, height: 22 }} tintColor={disabled ? DugmeRenk.kapaliYazi : Brand.black} /> : null}
      sagIkon={trailing}
    />
  );
}

export const brandStyles = StyleSheet.create({
  card: { backgroundColor: Brand.surface, borderWidth: 1, borderColor: Brand.line, borderRadius: Kose.k24, padding: Bosluk.b18 },
});

const styles = StyleSheet.create({
  bar: { height: 68, flexDirection: 'row', alignItems: 'center', paddingHorizontal: Bosluk.b16, gap: Bosluk.b8 },
  logoSol: { flex: 1, justifyContent: 'center', marginLeft: Bosluk.b4 },
  // İç sayfada logo tam ortada: iki yandaki düğmelerden bağımsız (sağda eylem olsa da kaymaz).
  logoOrta: { position: 'absolute', top: 0, bottom: 0, left: 72, right: 72, alignItems: 'center', justifyContent: 'center' },
  bosluk: { flex: 1 },
  h1: { fontFamily: BrandFonts.display, fontSize: Yazi.baslik, lineHeight: 38, letterSpacing: -0.5, color: Brand.text },
  h1Compact: { fontSize: Yazi.baslik, lineHeight: 38 },
  h1IkiSatir: { fontSize: Yazi.sayac, lineHeight: 34, letterSpacing: 0 },
  h2: { fontFamily: BrandFonts.display, fontSize: Yazi.sayfa, letterSpacing: -0.3, color: Brand.text, marginTop: 26, marginBottom: Bosluk.b10 },
  body: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.textMuted },
  lead: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.text, marginTop: Bosluk.b12 },
  label: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, letterSpacing: 1.2, textTransform: 'uppercase', color: Brand.textMuted },
  footer: { paddingHorizontal: Bosluk.b20, paddingTop: Bosluk.b12, borderTopWidth: 1, borderTopColor: Brand.line, backgroundColor: Brand.black },
});
