import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useFollow } from '@/lib/follow-context';

/**
 * Üst çubuğun sağındaki bildirim düğmesi = Tasarım 31 "Kemerli kapı kutusu" (Fambo seçti, 19 Ara 2026):
 * üstü kemerli kutu, soluk sarı zemin, sarı çizgi zil; okunmamış bildirim varsa köşede sarı sayı rozeti.
 * Basınca Bildirimler açılır. Alttaki sarı "Oluştur" ziline dokunulmaz.
 */
export function ZilDugmesi() {
  const { unread } = useFollow();
  const sayi = unread > 0 ? unread : 0;
  return (
    <Pressable
      testID="bildirimler-ac"
      onPress={() => router.push('/bildirimler')}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={sayi ? `Bildirimler, ${sayi} okunmamış` : 'Bildirimler'}
      style={stil.kenar}>
      {({ pressed }) => (
        <View style={[stil.kutu, pressed && stil.basili]}>
          <Image source={require('@/assets/images/menu-icons/bell.png')} style={stil.ikon} tintColor={Brand.yellow} />
          {sayi ? (
            <View style={stil.rozet} testID="bildirimler-ac-rozet">
              <Text style={stil.rozetYazi} maxFontSizeMultiplier={1.1}>
                {sayi > 99 ? '99+' : sayi}
              </Text>
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const stil = StyleSheet.create({
  // Sağ kenar boşluğu soldaki menü simgesiyle eşit (test bulgusu 19 Ara).
  kenar: { marginRight: Bosluk.b12 },
  kutu: {
    width: 44,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: Bosluk.b4,
    backgroundColor: Brand.yellowA20,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomLeftRadius: Kose.k8,
    borderBottomRightRadius: Kose.k8,
  },
  basili: { backgroundColor: Brand.yellowA35, transform: [{ scale: 0.97 }] },
  ikon: { width: 26, height: 26 },
  rozet: {
    position: 'absolute',
    top: -6,
    right: -8,
    minWidth: 20,
    height: 20,
    borderRadius: Kose.k8,
    paddingHorizontal: Bosluk.b4,
    backgroundColor: Brand.yellow,
    borderWidth: 2,
    borderColor: Brand.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rozetYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.etiket, color: Brand.black },
});
