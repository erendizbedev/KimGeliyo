import type { Session } from '@supabase/supabase-js';
import { createContext, use, useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';

import { readCachedProfile, writeCachedProfile, type Profile } from '@/lib/profile-cache';
import { supabase } from '@/lib/supabase';

export type { Profile } from '@/lib/profile-cache';
export { authErrorMessage } from '@/lib/errors';

/** 'error': sunucuya ulaşılamadı ve önbellekte profil yok (çevrimdışı ilk açılış gibi). */
export type ProfileStatus = 'idle' | 'loading' | 'ready' | 'error';

type AuthState = {
  session: Session | null;
  profile: Profile | null;
  profileStatus: ProfileStatus;
  /** Oturumdaki kullanıcının profili en az bir kez (sunucudan ya da cihazdan) yüklendi mi? */
  profileChecked: boolean;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

/** Açılışta oturum bu süre içinde gelmezse uygulama yine de açılır (splash'te takılmaz). */
const INITIAL_SESSION_TIMEOUT_MS = 8000;

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>('idle');
  const [loading, setLoading] = useState(true);
  const [checkedUserId, setCheckedUserId] = useState<string | null>(null);

  // Son istenen kullanıcı ve istek sırası: eski bir yanıt yenisinin üstüne yazmasın.
  const requestSeq = useRef(0);
  const loadedUserId = useRef<string | null>(null);

  const loadProfile = useCallback(async (userId: string | undefined) => {
    const seq = ++requestSeq.current;
    if (!userId) {
      loadedUserId.current = null;
      setCheckedUserId(null);
      setProfile(null);
      setProfileStatus('idle');
      return;
    }
    setProfileStatus('loading');
    let fresh: Profile | null = null;
    let failed = false;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, username, avatar_url')
        .eq('id', userId)
        .maybeSingle();
      if (error) failed = true;
      else fresh = data ?? null;
    } catch {
      failed = true;
    }
    if (seq !== requestSeq.current) return;

    if (!failed) {
      loadedUserId.current = userId;
      writeCachedProfile(userId, fresh);
      setCheckedUserId(userId);
      setProfile(fresh);
      setProfileStatus('ready');
      return;
    }
    // Ağ hatası: önceki profili koru, yoksa cihazdaki son kopyayı kullan.
    // Aksi halde kullanıcı yanlışlıkla "profil oluştur" ekranına düşerdi.
    const cached = readCachedProfile(userId);
    if (cached) {
      loadedUserId.current = userId;
      setCheckedUserId(userId);
      setProfile(cached);
      setProfileStatus('ready');
    } else {
      setProfile((prev) => (prev?.id === userId ? prev : null));
      setProfileStatus((prev) => (prev === 'ready' && loadedUserId.current === userId ? 'ready' : 'error'));
    }
  }, []);

  useEffect(() => {
    let active = true;
    let initialised = false;

    const finishInitial = () => {
      if (active && !initialised) {
        initialised = true;
        setLoading(false);
      }
    };
    const timeout = setTimeout(finishInitial, INITIAL_SESSION_TIMEOUT_MS);

    // INITIAL_SESSION olayı abone olunca gelir; ayrıca getSession çağırmaya gerek yok
    // (profil açılışta iki kez çekilmesin).
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (!active) return;
      setSession(next);
      const userId = next?.user.id;
      // Token yenilenmesi vb. olaylarda kullanıcı değişmediyse profili yeniden çekme.
      const sameUser = !!userId && userId === loadedUserId.current;
      if (sameUser && event !== 'USER_UPDATED') {
        finishInitial();
        return;
      }
      // Supabase çağrısını dinleyicinin dışında yap (auth kilidinde kilitlenmeyi önler).
      setTimeout(() => {
        loadProfile(userId).finally(finishInitial);
      }, 0);
    });

    return () => {
      active = false;
      clearTimeout(timeout);
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const userId = session?.user.id;
  const profileChecked = !!userId && checkedUserId === userId;
  const refreshProfile = useCallback(() => loadProfile(userId), [loadProfile, userId]);

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // Çevrimdışıyken sunucuya ulaşılamasa da yerel oturum silinir.
    }
  }, []);

  return (
    <AuthContext value={{ session, profile, profileStatus, profileChecked, loading, refreshProfile, signOut }}>
      {children}
    </AuthContext>
  );
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error('useAuth, AuthProvider içinde kullanılmalı');
  return ctx;
}
