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
import { ZilDugmesi } from '@/components/kimgeliyo/zil-dugmesi';
import { IcSayfaMenusu, useIcSayfaMenusu, useListeAltBoslugu } from '@/components/kimgeliyo/yuzen-menu';
import { AuroraArkaPlan, LogoYazi, YuvarlakIkonDugme } from '@/components/sevdigim';
import { Dugme, DugmeRenk } from '@/components/ui/dugme';
import { Brand, BrandFonts } from '@/constants/brand';
import { Yazi } from '@/constants/yazi';
import { SONA_YAKIN_PX, SonaYakinContext, type SonaYakinDinleyici } from '@/hooks/use-artimli-liste';
import { useKlavyeAcik, useKlavyeKaydirma } from '@/hooks/use-klavye';
import { olcekli } from '@/lib/arayuz-olcegi';
import { goBackOrHome, handleHardwareBack, isHomeRoute } from '@/lib/navigation';
import { Bosluk, Kose, SAYFA_KENAR } from '@/constants/olcu';

/**
 * Sabit üst çubuk (Sevdiğim Tasarım; iyileştirme Madde 6). Kaydırılan içeriğin dışında, her sayfada aynı yerde ve aynı ölçüde.
 * - Ana sekmeler: solda "KimGeliyo?" logo yazısı; sağda `right` (varsa), Tasarım 413 bildirim kapsülü (çan + okunmamış sayısı), menü.
 * - İç sayfalar: solda yuvarlak geri, ortada logo, sağda `right` (sayfanın eylemi; yoksa boş yer, logo ortada kalır).
 * `zil`: zil düğmesi; sekmelerde varsayılan açık, iç sayfalarda kapalı.
 * Geri tuşu: geçmiş varsa bir önceki sayfa, yoksa ana ekran. Android geri tuşu da aynı kurala uyar.
 * `back` verilmezse ana ekran olup olmadığına bakılarak kendiliğinden seçilir.
 */
export function AppHeader({ right, back, zil }: { right?: ReactNode; back?: boolean; zil?: boolean }) {
  const { open } = useDrawer();
  // Ekranın kendi rotası: arkada bekleyen ana ekran da doğru çizilir.
  const route = useRoute();
  const showBack = back ?? !isHomeRoute(route.name);
  // Tasarım 413 (Fambo 20 Ara): Bildirimler alt menüden kalktı; ana sekmelerde sağ üstte kapsül düğme.
  const zilGoster = zil ?? !showBack;

  // Sistem geri tuşu: iç sayfa linkle doğrudan açıldıysa uygulamadan çıkmak yerine ana ekrana dön.
  useFocusEffect(
    useCallback(() => {
      if (!showBack) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => handleHardwareBack(false, router));
      return () => sub.remove();
    }, [showBack]),
  );

  const zilBtn = zilGoster ? <ZilDugmesi /> : null;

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
          titresim={false}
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

/** Sayfa iskeleti: güvenli alan + başlık + kaydırılabilir içerik. Alt şeridi olmayan iç sayfalarda altta sekmelerin menüsü de görünür (Tasarım 913). */
/** `bareFooter`: alt şerit kendi arka planını ve güvenli alan boşluğunu çizer (ör. ana ekranın alt menüsü). */
/** `onRefresh`: verilirse aşağı çekince yenilenir (sarı halka); verilmezse sayfa eskisi gibi. */
export function Screen({
  header,
  children,
  footer,
  bareFooter,
  onRefresh,
}: {
  header: ReactNode;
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
  // Alt boşluk: sekmede menü + güvenli alan + "+" taşması + pay (son satır menünün altında kalmaz).
  const icMenu = useIcSayfaMenusu(!!footer);
  const listeAlt = useListeAltBoslugu(icMenu);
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
        contentContainerStyle={[styles.icerik, { paddingBottom: footer ? 20 : listeAlt }]}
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
      {/* Alt buton sabit şeritte: listenin üstüne binmez. */}
      {footer ? bareFooter ? footer : <View style={[styles.footer, { paddingBottom: (klavyeAcik ? 0 : insets.bottom) + 14 }]}>{footer}</View> : null}
      {icMenu ? <IcSayfaMenusu /> : null}
    </KeyboardAvoidingView>
  );
}

export function Body({ children, style, lead }: { children: ReactNode; style?: TextStyle; lead?: boolean }) {
  return (
    <Text style={[lead ? styles.lead : styles.body, style ? olcekli(style as Record<string, unknown>) : null]} maxFontSizeMultiplier={1.3}>
      {children}
    </Text>
  );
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
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: SAYFA_KENAR, gap: Bosluk.b8 },
  logoSol: { flex: 1, minWidth: 0, justifyContent: 'center' },
  icerik: { paddingHorizontal: SAYFA_KENAR, paddingTop: Bosluk.b8 },
  // İç sayfada logo tam ortada: iki yandaki düğmelerden bağımsız (sağda eylem olsa da kaymaz).
  logoOrta: { position: 'absolute', top: 0, bottom: 0, left: 72, right: 72, alignItems: 'center', justifyContent: 'center' },
  bosluk: { flex: 1 },
  body: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.textMuted },
  lead: { fontFamily: BrandFonts.body, fontSize: Yazi.kart, lineHeight: 23, color: Brand.text, marginTop: Bosluk.b12 },
  footer: { paddingHorizontal: SAYFA_KENAR, paddingTop: Bosluk.b12, borderTopWidth: 1, borderTopColor: Brand.line, backgroundColor: Brand.black },
});
