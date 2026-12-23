import type { ReactNode } from 'react';

import { AppHeader, Screen } from '@/components/drawer/brand-ui';
import { ListeIskelet } from '@/components/kimgeliyo/iskelet-kart';
import { useAuth } from '@/lib/auth';

/** Açılışta oturum sunucudan okunurken (kısa süre) sayfa yerine üst çubuk ve iskelet; oturum gelince sayfa kurulur. */
export function OturumKapisi({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  if (session) return <>{children}</>;
  return (
    <Screen header={<AppHeader />}>
      <ListeIskelet adet={4} testID="oturum-iskelet" />
    </Screen>
  );
}
