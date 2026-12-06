import { Stack } from 'expo-router';

import { Brand } from '@/components/auth-ui';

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
