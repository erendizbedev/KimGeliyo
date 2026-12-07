import { createContext, use, useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';

import { authService } from '@/lib/auth-backend';
import type { Profile, ProfilePatch, Session, SignUpInput, SocialProvider } from '@/lib/auth-service';

export type { Profile, Session } from '@/lib/auth-service';
export { authErrorMessage } from '@/lib/errors';

/** 'error': profil cihazdan okunamadı. */
export type ProfileStatus = 'idle' | 'loading' | 'ready' | 'error';

type AuthState = {
  session: Session | null;
  profile: Profile | null;
  profileStatus: ProfileStatus;
  /** Oturumdaki kullanıcının profili en az bir kez yüklendi mi? */
  profileChecked: boolean;
  loading: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signInWithProvider: (provider: SocialProvider) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<void>;
  setAvatar: (sourceUri: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>('idle');
  const [checkedUserId, setCheckedUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const requestSeq = useRef(0);

  const loadProfile = useCallback(async (userId: string | undefined) => {
    const seq = ++requestSeq.current;
    if (!userId) {
      setProfile(null);
      setCheckedUserId(null);
      setProfileStatus('idle');
      return;
    }
    setProfileStatus('loading');
    try {
      const p = await authService.getProfile(userId);
      if (seq !== requestSeq.current) return;
      setProfile(p);
      setCheckedUserId(userId);
      setProfileStatus('ready');
    } catch {
      if (seq !== requestSeq.current) return;
      setProfileStatus('error');
    }
  }, []);

  const applySession = useCallback(
    async (next: Session | null) => {
      setSession(next);
      await loadProfile(next?.userId);
    },
    [loadProfile],
  );

  useEffect(() => {
    let active = true;
    authService
      .restoreSession()
      .catch(() => null)
      .then(async (s) => {
        if (!active) return;
        await applySession(s);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applySession]);

  const userId = session?.userId;
  const profileChecked = !!userId && checkedUserId === userId;

  const signIn = useCallback(
    async (username: string, password: string) => applySession(await authService.signIn(username, password)),
    [applySession],
  );
  const signUp = useCallback(
    async (input: SignUpInput) => applySession(await authService.signUp(input)),
    [applySession],
  );
  const signInWithProvider = useCallback(
    async (provider: SocialProvider) => applySession(await authService.signInWithProvider(provider)),
    [applySession],
  );
  const signOut = useCallback(async () => {
    try {
      await authService.signOut();
    } catch {
      // Depodan silinemese bile ekrandaki oturum kapanır; bir sonraki açılışta tekrar denenir.
    }
    await applySession(null);
  }, [applySession]);
  const updateProfile = useCallback(
    async (patch: ProfilePatch) => {
      if (!userId) return;
      setProfile(await authService.updateProfile(userId, patch));
    },
    [userId],
  );
  const setAvatar = useCallback(
    async (sourceUri: string) => {
      if (!userId) return;
      setProfile(await authService.setAvatar(userId, sourceUri));
    },
    [userId],
  );
  const refreshProfile = useCallback(() => loadProfile(userId), [loadProfile, userId]);

  return (
    <AuthContext
      value={{
        session,
        profile,
        profileStatus,
        profileChecked,
        loading,
        signIn,
        signUp,
        signInWithProvider,
        signOut,
        updateProfile,
        setAvatar,
        refreshProfile,
      }}>
      {children}
    </AuthContext>
  );
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error('useAuth, AuthProvider içinde kullanılmalı');
  return ctx;
}
