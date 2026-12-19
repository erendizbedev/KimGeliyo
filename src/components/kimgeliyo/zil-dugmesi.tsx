import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MenuIkon } from '@/components/kimgeliyo/menu-ikon';
import { Brand, BrandFonts, TOUCH_MIN } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { useFollow } from '@/lib/follow-context';

/**
 * Üst çubuğun sağındaki bildirim düğmesi, Tasarım 31 "Kemerli kapı kutusu" (Fambo seçti, 19 Ara 2026):
 * üstü kemerli kutu, soluk sarı zemin, sarı çizgi zil; okunmamış varsa köşede sarı sayı rozeti. Basınca Bildirimler açılır.
 * Alttaki sarı "etkinlik oluştur" zili bu değil (yuzen-menu.tsx), ona dokunulmaz.
 */
export function ZilDugmesi() {
  const { unread } = useFollow();
  const sayi = unread > 0 ? unread : 0;
  return (
    <Pressable
      testID="bildirimler-ac"
      onPress={() => router.push('/bildirimler')}
      accessibilityRole="button"
      accessibilityLabel={sayi ? `Bildirimler, ${sayi} okunmamış` : 'Bildirimler'}
      hitSlop={4}
      style={styles.dokunma}>
      {({ pressed }) => (
        <View style={[styles.kutu, pressed && styles.basili]}>
          <MenuIkon ad="zil" renk={Brand.yellow} boyut={22} />
          {sayi ? (
            <View style={styles.rozet} testID="bildirimler-ac-rozet">
              <Text style={styles.rozetYazi} maxFontSizeMultiplier={1.1}>
                {sayi > 9 ? '9+' : sayi}
              </Text>
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dokunma: { minWidth: TOUCH_MIN, minHeight: TOUCH_MIN, alignItems: 'center', justifyContent: 'center' },
  kutu: {
    width: 40,
    height: 44,
    borderTopLeftRadius: Kose.k20,
    borderTopRightRadius: Kose.k20,
    borderBottomLeftRadius: Kose.k4,
    borderBottomRightRadius: Kose.k4,
    backgroundColor: Brand.yellowSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  basili: { backgroundColor: Brand.yellowA28, transform: [{ scale: 0.96 }] },
  rozet: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: Bosluk.b4,
    borderRadius: Kose.tam,
    backgroundColor: Brand.yellow,
    borderWidth: 2,
    borderColor: Brand.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rozetYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.minik, lineHeight: 12, color: Brand.black },
});
