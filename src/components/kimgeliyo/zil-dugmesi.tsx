import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand, BrandFonts } from '@/constants/brand';
import { Bosluk, Kose } from '@/constants/olcu';
import { Yazi } from '@/constants/yazi';
import { olcekli } from '@/lib/arayuz-olcegi';
import { dokunus } from '@/lib/dokunus';
import { useFollow } from '@/lib/follow-context';

/**
 * Üst çubuğun sağındaki bildirim düğmesi = Tasarım 413 "Kapsül buton" (Fambo onayladı, 20 Ara 2026):
 * koyu kapsül içinde çan; okunmamış bildirim varsa çanın yanında şeftali daire içinde sayı.
 * Basınca Bildirimler açılır. Bildirimler alt menüde yok (alt menü 5 öğe).
 */
export function ZilDugmesi() {
  const { unread } = useFollow();
  const sayi = unread > 0 ? unread : 0;
  return (
    <Pressable
      testID="ust-bildirimler"
      onPress={() => {
        dokunus('hafif');
        router.push('/bildirimler');
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={sayi ? `Bildirimler, ${sayi} okunmamış` : 'Bildirimler'}
      style={({ pressed }) => [stil.kapsul, sayi ? stil.kapsulSayili : null, pressed && stil.basili]}>
      <Image
        source={require('@/assets/images/menu-icons/bell.png')}
        style={olcekli({ width: 22, height: 22 })}
        tintColor={Brand.text}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
      {sayi ? (
        <View style={stil.sayi} testID="ust-bildirimler-rozet">
          <Text style={stil.sayiYazi} maxFontSizeMultiplier={1.1}>
            {sayi > 99 ? '99+' : sayi}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const stil = StyleSheet.create({
  kapsul: {
    height: 48,
    minWidth: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Bosluk.b8,
    paddingHorizontal: Bosluk.b10,
    borderRadius: Kose.tam,
    backgroundColor: Brand.ikonDugme,
    borderWidth: 1,
    borderColor: Brand.line,
  },
  kapsulSayili: { paddingLeft: Bosluk.b12, paddingRight: Bosluk.b6 },
  basili: { backgroundColor: Brand.surfaceRaised, transform: [{ scale: 0.97 }] },
  sayi: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    paddingHorizontal: Bosluk.b6,
    backgroundColor: Brand.seftali,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sayiYazi: { fontFamily: BrandFonts.bodySemiBold, fontSize: Yazi.kucuk, color: Brand.black },
});
