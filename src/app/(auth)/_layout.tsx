import { Stack } from 'expo-router';

import { Brand } from '@/constants/brand';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Brand.black },
        animation: 'slide_from_right',
      }}
    />
  );
}
