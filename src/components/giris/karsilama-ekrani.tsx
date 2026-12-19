import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DugmeIkonu } from '@/components/drawer/sevdigim-ikon';
import { AuroraArkaPlan, CizgiDugme, GradyanDugme, GradyanYazi, LogoYazi } from '@/components/sevdigim';
import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { olcekli } from '@/lib/arayuz-olcegi';

import { useKapiZili } from './use-kapi-zili';

type Props = {
  onGiris: () => void;
  onTelefon: () => void;
  onKayitOl: () => void;
  onSifremiUnuttum: () => void;
  /** Açılışta kapı zili çalsın mı (varsayılan: evet). */
  zilCalsin?: boolean;
};

const IKONLAR = {
  dogumGunu: require('@/assets/images/etkinlik-3d/dogum-gunu.png'),
  kahvalti: require('@/assets/images/etkinlik-3d/kahvalti.png'),
  konser: require('@/assets/images/etkinlik-3d/konser.png'),
};

/** Yavaşça süzülen 3D etkinlik ikonu (Tasarım 44 üst kısım). Hareket azaltılmışsa durur. */
function YuzenIkon({ kaynak, boyut, aci, gecikme, ustBosluk }: { kaynak: number; boyut: number; aci: number; gecikme: number; ustBosluk: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.set(
      withDelay(
        gecikme,
        withRepeat(withTiming(-8, { duration: 2200, easing: Easing.inOut(Easing.sin), reduceMotion: ReduceMotion.System }), -1, true, undefined, ReduceMotion.System),
      ),
    );
  }, [y, gecikme]);
  const stil = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }, { rotate: `${aci}deg` }] }));
  const b = olcekli({ width: boyut, height: boyut });
  return (
    <Animated.View style={[styles.ikon, b, { borderRadius: b.width * 0.26, marginTop: ustBosluk }, stil]}>
      <Image source={kaynak} style={[b, { borderRadius: b.width * 0.26 }]} contentFit="cover" accessibilityIgnoresInvertColors />
    </Animated.View>
  );
}

/**
 * Girişsiz kullanıcının ilk ekranı (Sevdiğim Tasarım 44): üstte üç yüzen 3D ikon, logo ve slogan;
 * altta gradyan ana düğme (Giriş yap → kullanıcı adı formu), çerçeveli Telefonla giriş, gradyan kenarlı Üye ol, lavanta Şifremi unuttum.
 */
export function KarsilamaEkrani({ onGiris, onTelefon, onKayitOl, onSifremiUnuttum, zilCalsin = true }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  useKapiZili(zilCalsin);

  return (
    <View style={styles.ekran}>
      <StatusBar style="light" />
      <AuroraArkaPlan yukseklik={520} />
      <ScrollView contentContainerStyle={[styles.icerik, { paddingTop: top + Bosluk.b32, paddingBottom: Math.max(bottom, 12) + Bosluk.b12 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.ikonlar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <YuzenIkon kaynak={IKONLAR.dogumGunu} boyut={92} aci={-10} gecikme={0} ustBosluk={40} />
          <YuzenIkon kaynak={IKONLAR.kahvalti} boyut={112} aci={0} gecikme={500} ustBosluk={0} />
          <YuzenIkon kaynak={IKONLAR.konser} boyut={92} aci={10} gecikme={1000} ustBosluk={40} />
        </View>

        <View style={styles.slogan}>
          <LogoYazi boyut={52} />
          <GradyanYazi boyut={Yazi.sayfa + 2}>Kim geliyor, hemen gör.</GradyanYazi>
          <Text style={styles.alt}>Davet et, katılımı anında gör.</Text>
        </View>

        <View style={styles.dugmeler}>
          <GradyanDugme testID="karsilama-giris" etiket="Giriş yap" ikon={<DugmeIkonu ad="user" />} onPress={onGiris} yukseklik={60} />
          <CizgiDugme testID="karsilama-telefon" etiket="Telefonla giriş" ikon="phone" ikonRengi={Brand.lavanta} onPress={onTelefon} yukseklik={60} />
          <Text style={styles.soru}>Hesabın yok mu?</Text>
          <CizgiDugme testID="karsilama-kayit" etiket="Üye ol" ikon={<DugmeIkonu ad="user-plus" renk={Brand.nane} />} onPress={onKayitOl} yukseklik={60} />
          <Pressable testID="karsilama-sifremi-unuttum" onPress={onSifremiUnuttum} accessibilityRole="link" accessibilityLabel="Şifremi unuttum" hitSlop={8} style={styles.unuttum}>
            <Text style={styles.unuttumYazi}>Şifremi unuttum</Text>
          </Pressable>
          <Text style={styles.site} accessibilityElementsHidden importantForAccessibility="no">
            kimgeliyo.com
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  ekran: { flex: 1, backgroundColor: Brand.black },
  icerik: { flexGrow: 1, paddingHorizontal: Bosluk.b24 },
  ikonlar: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: Bosluk.b18, minHeight: 170 },
  ikon: { overflow: 'hidden', boxShadow: '0px 10px 28px 0px rgba(205,184,245,0.25)' },
  slogan: { alignItems: 'center', gap: Bosluk.b6, marginTop: Bosluk.b24 },
  alt: { fontFamily: BrandFonts.body, fontSize: Yazi.bolum, color: Brand.text, textAlign: 'center', marginTop: Bosluk.b4 },
  dugmeler: { marginTop: 'auto', paddingTop: Bosluk.b32, gap: Bosluk.b14 },
  soru: { fontFamily: BrandFonts.body, fontSize: Yazi.kart + 1, color: Brand.text, textAlign: 'center', marginTop: Bosluk.b4 },
  unuttum: { alignSelf: 'center', minHeight: 48, justifyContent: 'center' },
  unuttumYazi: { fontFamily: BrandFonts.bold, fontSize: Yazi.bolum, color: Brand.lavanta, textDecorationLine: 'underline' },
  site: { fontFamily: BrandFonts.bodyMedium, fontSize: Yazi.kart, color: Brand.textMuted, textAlign: 'center' },
});
