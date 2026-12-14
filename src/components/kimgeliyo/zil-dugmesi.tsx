import { router } from 'expo-router';

import { IconButton } from '@/components/drawer/brand-ui';
import { useFollow } from '@/lib/follow-context';

/** Üst çubuğun sağındaki zil: okunmamış bildirim sayısı rozetle, basınca Bildirimler açılır. */
export function ZilDugmesi() {
  const { unread } = useFollow();
  return (
    <IconButton
      testID="bildirimler-ac"
      icon={require('@/assets/images/menu-icons/bell.png')}
      label="Bildirimler"
      badge={unread}
      onPress={() => router.push('/bildirimler')}
    />
  );
}
