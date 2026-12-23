import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OturumKapisi } from '@/components/kimgeliyo/oturum-kapisi';
import { AltMenuBoslukContext, MENU_ALT_BOSLUK, MENU_YUKSEKLIK, YuzenMenu } from '@/components/kimgeliyo/yuzen-menu';
import { Brand } from '@/constants/brand';

/** Ana sayfa, Etkinlikler, Arkadaşlar, Profil: altta hep aynı yüzen menü (ortada + Oluştur). Diğer sayfalar bunun üstüne açılır. */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <AltMenuBoslukContext.Provider value={MENU_YUKSEKLIK + MENU_ALT_BOSLUK + insets.bottom}>
      <Tabs
        backBehavior="firstRoute"
        tabBar={(p) => <YuzenMenu {...p} />}
        // Profil bilgisi gelmeden profil sayfası kurulmaz (düzenleme alanları boş başlamasın).
        screenLayout={({ route, children }) => (route.name === 'profil' ? <OturumKapisi>{children}</OturumKapisi> : <>{children}</>)}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: Brand.black } }}>
        <Tabs.Screen name="index" options={{ title: 'Ana sayfa' }} />
        <Tabs.Screen name="etkinlikler" options={{ title: 'Etkinlikler' }} />
        <Tabs.Screen name="arkadaslar" options={{ title: 'Arkadaşlar' }} />
        <Tabs.Screen name="profil" options={{ title: 'Profil' }} />
      </Tabs>
    </AltMenuBoslukContext.Provider>
  );
}
