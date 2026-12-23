import { createContext, use, useCallback, useEffect, useRef, useState, type PropsWithChildren } from 'react';

import { accountService, etkinlikleriOnYukle, onYuklemeyiBirak } from '@/lib/kimgeliyo-backend';
import { authService, cleanupLegacyData, depodanHemenOku, deviceStore } from '@/lib/auth-backend';
import { nativeReminders } from '@/lib/event-reminders-native';
import { registerPush, unregisterPush } from '@/lib/push-native';
import type { Account, Profile, ProfilePatch, ResetPasswordInput, Session, SignUpInput, SocialProvider } from '@/lib/auth-service';
import { sesTercihKaynaginiAyarla, sesTercihiniYukle } from '@/lib/ses-tercih';
import { titresimTercihiniYukle } from '@/lib/titresim';
import { onSessionExpired, TOKEN_KEY } from '@/lib/session-store';

export type { Profile, Session } from '@/lib/auth-service';
export { authErrorMessage } from '@/lib/errors';

/**
 * 'offline': oturum anahtarı var ama sunucuya ulaşılamadı (profil telefonda saklanmadığı için
 * "Tekrar dene" ekranı gösterilir).
 */
export type ProfileStatus = 'idle' | 'ready' | 'offline';

type AuthState = {
  session: Session | null;
  profile: Profile | null;
  profileStatus: ProfileStatus;
  /** Telefonda oturum anahtarı var mı, henüz bilinmiyor (yalnız web'de ya da depo hemen okunamazsa). */
  loading: boolean;
  /** Anahtar var, profil sunucudan okunuyor: ilk ekran beklemeden iskeletiyle gösterilir. */
  restoring: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signInWithProvider: (provider: SocialProvider) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<void>;
  /** Küçültülmüş JPEG'i (base64, avatar.ts prepareAvatar) sunucuya yükler. */
  setAvatar: (base64Jpeg: string) => Promise<void>;
  /** Profil fotoğrafını sunucudan siler. */
  removeAvatar: () => Promise<void>;
  /** Profili sunucudan yeniden okur (bağlantı hatasında "Tekrar dene"). */
  refreshProfile: () => Promise<void>;
  /** Şifremi unuttum: kurtarma koduyla yeni şifre; başarılıysa oturum açılır ve yeni kod gösterilir. */
  resetPassword: (input: ResetPasswordInput) => Promise<void>;
  /** Yeni kurtarma kodu üretir (eskisi geçersiz olur) ve gösterir. */
  newRecoveryCode: () => Promise<void>;
  hasRecoveryCode: () => Promise<boolean>;
  /** Bir kez gösterilecek kurtarma kodu; yalnızca bellekte durur, telefona yazılmaz. */
  recoveryCode: string | null;
  /** "Kaydettim": kodu bellekten de siler. */
  dismissRecoveryCode: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

/** Eski sürüm verisinin silinmesi açılışla yarışmasın: ilk ekran çizildikten sonra. */
const TEMIZLIK_GECIKMESI_MS = 4000;
const PUSH_GECIKMESI_MS = 1500;

/** Ses tercihi sunucudan okunur/yazılır (GET/PATCH /me/settings). */
const soundSource = {
  oku: async () => (await accountService.getSettings()).app_sounds,
  yaz: async (acik: boolean) => (await accountService.updateSettings({ app_sounds: acik })).app_sounds,
};

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>('idle');
  // undefined: hemen okunamadı · null: oturum yok (karşılama hemen açılır) · anahtar: ana ekran hemen açılır.
  const [ilkAnahtar] = useState(() => depodanHemenOku(TOKEN_KEY));
  const [loading, setLoading] = useState(ilkAnahtar === undefined);
  const [restoring, setRestoring] = useState(!!ilkAnahtar);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const seq = useRef(0);
  const pushZamani = useRef<ReturnType<typeof setTimeout>>(undefined);

  const apply = useCallback((account: Account | null) => {
    seq.current++;
    setRecoveryCode(account?.recoveryCode ?? null);
    setSession(account?.session ?? null);
    setProfile(account?.profile ?? null);
    setProfileStatus(account ? 'ready' : 'idle');
    setRestoring(false);
    if (!account) onYuklemeyiBirak();
    sesTercihKaynaginiAyarla(account ? soundSource : null);
    if (account) void sesTercihiniYukle();
    // Telefon bildirimi (push) anahtarı sunucuya kaydedilir; ilk listenin çizimiyle yarışmaz.
    clearTimeout(pushZamani.current);
    if (account) pushZamani.current = setTimeout(() => void registerPush(), PUSH_GECIKMESI_MS);
  }, []);

  /** Oturum anahtarıyla profili sunucudan okur; ulaşılamazsa 'offline'. */
  const restore = useCallback(async () => {
    const mine = ++seq.current;
    // Profil beklenirken etkinlik listesi de yola çıkar (sırayla değil, birlikte).
    etkinlikleriOnYukle();
    try {
      const account = await authService.restoreSession();
      // Oturum yoksa (sunucu anahtarı reddetti) önceki hesabın hatırlatmaları telefonda kalmaz.
      if (!account) void nativeReminders.cancelAll().catch(() => {});
      if (mine === seq.current) apply(account);
    } catch {
      if (mine !== seq.current) return;
      onYuklemeyiBirak();
      setRestoring(false);
      setSession(null);
      setProfile(null);
      setProfileStatus('offline');
    }
  }, [apply]);

  useEffect(() => {
    let active = true;
    void titresimTercihiniYukle(deviceStore);
    void Promise.resolve().then(restore).finally(() => {
      if (active) setLoading(false);
    });
    // Eski sürümlerin telefondaki verisi silinir (yalnızca oturum anahtarı ve telefona özgü tercihler kalır).
    const temizlik = setTimeout(() => void cleanupLegacyData().catch(() => 0), TEMIZLIK_GECIKMESI_MS);
    return () => {
      active = false;
      clearTimeout(temizlik);
    };
  }, [restore]);

  const signOut = useCallback(async () => {
    clearTimeout(pushZamani.current);
    // Oturum kapanmadan bu telefonun push anahtarı sunucudan silinir (artık bildirim gelmez).
    await unregisterPush().catch(() => {});
    try {
      await authService.signOut();
    } catch {
      // Ekrandaki oturum yine kapanır.
    }
    // Çıkışta (401 ile düşen oturum dahil) eski hesabın etkinlik hatırlatmaları ve başlıkları silinir.
    void nativeReminders.cancelAll().catch(() => {});
    apply(null);
  }, [apply]);

  // Sunucu oturum anahtarını reddederse (401) oturum kapanır, giriş ekranına dönülür.
  useEffect(() => onSessionExpired(() => void signOut()), [signOut]);

  const signIn = useCallback(
    async (username: string, password: string) => apply(await authService.signIn(username, password)),
    [apply],
  );
  const signUp = useCallback(async (input: SignUpInput) => apply(await authService.signUp(input)), [apply]);
  const signInWithProvider = useCallback(
    async (provider: SocialProvider) => apply(await authService.signInWithProvider(provider)),
    [apply],
  );
  const updateProfile = useCallback(async (patch: ProfilePatch) => {
    setProfile(await authService.updateProfile(patch));
  }, []);
  const setAvatar = useCallback(async (base64Jpeg: string) => {
    setProfile(await authService.uploadAvatar(base64Jpeg));
  }, []);
  const removeAvatar = useCallback(async () => {
    setProfile(await authService.removeAvatar());
  }, []);
  const refreshProfile = useCallback(async () => {
    if (!session) return restore();
    setProfile(await authService.getProfile());
  }, [restore, session]);
  const resetPassword = useCallback(async (input: ResetPasswordInput) => apply(await authService.resetPassword(input)), [apply]);
  const newRecoveryCode = useCallback(async () => setRecoveryCode(await authService.newRecoveryCode()), []);
  const hasRecoveryCode = useCallback(() => authService.hasRecoveryCode(), []);
  const dismissRecoveryCode = useCallback(() => setRecoveryCode(null), []);

  return (
    <AuthContext
      value={{
        session,
        profile,
        profileStatus,
        loading,
        restoring,
        signIn,
        signUp,
        signInWithProvider,
        signOut,
        updateProfile,
        setAvatar,
        removeAvatar,
        refreshProfile,
        resetPassword,
        newRecoveryCode,
        hasRecoveryCode,
        recoveryCode,
        dismissRecoveryCode,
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
