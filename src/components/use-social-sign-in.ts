import { useState } from 'react';

import { AuthError, type SocialProvider } from '@/lib/auth-service';
import { useAuth } from '@/lib/auth';
import { errorToMessage } from '@/lib/errors';

const NAMES: Record<SocialProvider, string> = { google: 'Google', apple: 'Apple' };

/** Google / Apple butonlarının durumu. Henüz kapalıysa "yakında" bilgisi gösterir. */
export function useSocialSignIn() {
  const { signInWithProvider } = useAuth();
  const [busy, setBusy] = useState<SocialProvider | null>(null);
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');

  async function start(provider: SocialProvider) {
    if (busy) return;
    setInfo('');
    setError('');
    setBusy(provider);
    try {
      await signInWithProvider(provider); // Başarılıysa yönlendirme otomatik.
    } catch (e) {
      if (e instanceof AuthError && e.code === 'not_supported') {
        setInfo(`${NAMES[provider]} ile giriş yakında açılacak.`);
      } else {
        setError(errorToMessage(e));
      }
    } finally {
      setBusy(null);
    }
  }

  return { busy, info, error, start };
}
