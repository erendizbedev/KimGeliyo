import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DrawerProvider } from '@/components/drawer/drawer-menu';
import { BekleyenBaglantiAcici } from '@/components/kimgeliyo/bekleyen-baglanti-acici';
import { NotificationOpener } from '@/components/kimgeliyo/notification-opener';
import { Brand } from '@/constants/brand';
import { FollowProvider } from '@/lib/follow-context';
import { KimGeliyoProvider } from '@/lib/kimgeliyo-context';

/** Derin linkle iç sayfa açılsa da geri tuşu alt menülü sayfalara döner. */
export const unstable_settings = { initialRouteName: '(tabs)' };

/** Giriş yapıldıktan sonraki bölüm: sol üstte çekmece menü. */
export default function AppLayout() {
  return (
    <KimGeliyoProvider>
      <FollowProvider>
      <DrawerProvider>
        <StatusBar style="light" />
        <NotificationOpener />
        <BekleyenBaglantiAcici />
        <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: Brand.black } }} />
      </DrawerProvider>
      </FollowProvider>
    </KimGeliyoProvider>
  );
}
