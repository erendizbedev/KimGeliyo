import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DrawerProvider } from '@/components/drawer/drawer-menu';
import { NotificationOpener } from '@/components/kimgeliyo/notification-opener';
import { Brand } from '@/constants/brand';
import { FollowProvider } from '@/lib/follow-context';
import { KimGeliyoProvider } from '@/lib/kimgeliyo-context';

/** Giriş yapıldıktan sonraki bölüm: sol üstte çekmece menü. */
export default function AppLayout() {
  return (
    <KimGeliyoProvider>
      <FollowProvider>
      <DrawerProvider>
        <StatusBar style="light" />
        <NotificationOpener />
        <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: Brand.black } }} />
      </DrawerProvider>
      </FollowProvider>
    </KimGeliyoProvider>
  );
}
