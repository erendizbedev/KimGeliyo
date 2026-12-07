import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DrawerProvider } from '@/components/drawer/drawer-menu';
import { Brand } from '@/constants/brand';

/** Giriş yapıldıktan sonraki bölüm: sol üstte çekmece menü. */
export default function AppLayout() {
  return (
    <DrawerProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: Brand.black } }} />
    </DrawerProvider>
  );
}
