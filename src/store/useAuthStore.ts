import {
  User,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { create } from 'zustand';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import { clearLastUiHint, clearScrollCache, syncRouteHash } from '../utils/uiSession';
import {
  connectGoogleDocs,
  disconnectGoogleDocs,
  hasGoogleDocsToken,
  setGoogleDriveAccessToken,
} from '../services/googleDocsService';
import {
  CineCoreUserProfile,
  ensureUserProfile,
  saveUserProfilePatch,
} from '../services/userProfileService';

let authEpoch = 0;

function isFirestoreUnavailableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = String((err as { code?: string }).code || '').toLowerCase();
  const msg = String((err as { message?: string }).message || '').toLowerCase();
  return (
    code === 'failed-precondition' ||
    code === 'unavailable' ||
    code === 'permission-denied' ||
    code === 'not-found' ||
    msg.includes('firestore') ||
    msg.includes('has not been used') ||
    msg.includes('api is disabled') ||
    msg.includes('offline')
  );
}

interface AuthState {
  initialized: boolean;
  loading: boolean;
  user: User | null;
  profile: CineCoreUserProfile | null;
  firestoreUnavailable: boolean;
  profileError: string | null;
  error: string | null;
  profileModalOpen: boolean;
  googleDriveConnected: boolean;

  initAuthListener: (onSignedIn?: (user: User) => void, onSignedOut?: () => void) => () => void;
  refreshProfile: () => Promise<void>;
  signInGoogle: () => Promise<void>;
  connectGoogleDrive: () => Promise<boolean>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfile: (
    patch: Partial<
      Pick<
        CineCoreUserProfile,
        | 'displayName'
        | 'role'
        | 'studioName'
        | 'phone'
        | 'location'
        | 'bio'
        | 'preferredTheme'
        | 'preferredLanguage'
        | 'defaultCurrency'
        | 'onboardingCompleted'
      >
    >
  ) => Promise<void>;
  setProfileModalOpen: (open: boolean) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  initialized: !isFirebaseConfigured,
  loading: false,
  user: null,
  profile: null,
  firestoreUnavailable: false,
  profileError: null,
  error: null,
  profileModalOpen: false,
  googleDriveConnected: false,

  initAuthListener: (onSignedIn, onSignedOut) => {
    if (!isFirebaseConfigured || !auth) {
      set({ initialized: true, user: null, profile: null, firestoreUnavailable: false, profileError: null });
      return () => {};
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      const myEpoch = ++authEpoch;
      if (!user) {
        disconnectGoogleDocs();
        // Clear user state before notifying downstream stores so no debounced persist reads a stale UID
        set({
          initialized: true,
          user: null,
          profile: null,
          firestoreUnavailable: false,
          profileError: null,
          profileModalOpen: false,
          googleDriveConnected: false,
          loading: false,
        });
        onSignedOut?.();
        return;
      }

      set({
        user,
        profile: null,
        firestoreUnavailable: false,
        profileError: null,
        initialized: true,
        loading: true,
        error: null,
      });
      onSignedIn?.(user);

      try {
        const profile = await ensureUserProfile(user);
        if (myEpoch !== authEpoch || get().user?.uid !== user.uid) return;
        set({ profile, firestoreUnavailable: false, profileError: null, loading: false });
      } catch (err: any) {
        if (myEpoch !== authEpoch || get().user?.uid !== user.uid) return;
        const unavailable = isFirestoreUnavailableError(err);
        // Never block or show a frightening error during login when Firestore is simply not enabled yet
        set({
          profile: null,
          firestoreUnavailable: unavailable,
          profileError: unavailable ? 'Extended profile details are currently unavailable.' : null,
          loading: false,
          error: null,
        });
      }
    });
    return unsub;
  },

  refreshProfile: async () => {
    const user = get().user;
    if (!user) return;
    const myEpoch = authEpoch;
    set({ loading: true, profileError: null });
    try {
      const profile = await ensureUserProfile(user);
      if (myEpoch !== authEpoch || get().user?.uid !== user.uid) return;
      set({ profile, firestoreUnavailable: false, profileError: null, loading: false });
    } catch (err: any) {
      if (myEpoch !== authEpoch || get().user?.uid !== user.uid) return;
      const unavailable = isFirestoreUnavailableError(err);
      set({
        profile: null,
        firestoreUnavailable: unavailable,
        profileError: unavailable
          ? 'Extended profile details are currently unavailable.'
          : err?.message || 'Could not load profile details right now.',
        loading: false,
      });
    }
  },

  signInGoogle: async () => {
    if (!auth || !googleProvider) {
      set({ error: 'Sign-in is temporarily unavailable. Please try again later.' });
      return;
    }
    set({ loading: true, error: null });
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const oauthCred = GoogleAuthProvider.credentialFromResult(cred);
      if (oauthCred?.accessToken) {
        setGoogleDriveAccessToken(oauthCred.accessToken);
        set({ googleDriveConnected: true, loading: false });
      } else {
        set({ googleDriveConnected: hasGoogleDocsToken(), loading: false });
      }
    } catch (err: any) {
      const code = err?.code || '';
      // User dismissed or double-clicked popup — stay calm without showing a harsh error
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        set({ loading: false, error: null });
        return;
      }
      set({
        loading: false,
        error:
          code === 'auth/unauthorized-domain'
            ? 'This domain is not yet authorized for Google Sign-In.'
            : err?.message || 'Google sign-in failed.',
      });
    }
  },

  connectGoogleDrive: async () => {
    try {
      await connectGoogleDocs();
      set({ googleDriveConnected: true, error: null });
      return true;
    } catch (err: any) {
      set({
        googleDriveConnected: hasGoogleDocsToken(),
        error: err?.message || 'Could not grant Google Drive permission.',
      });
      return false;
    }
  },

  signInEmail: async (email, password) => {
    if (!auth) return;
    set({ loading: true, error: null });
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      set({ loading: false, error: err?.message || 'Email sign-in failed.' });
    }
  },

  signUpEmail: async (email, password, displayName) => {
    if (!auth) return;
    const myEpoch = authEpoch;
    set({ loading: true, error: null });
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (displayName.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() });
      }
      try {
        const profile = await ensureUserProfile(cred.user);
        if (get().user?.uid !== cred.user.uid && myEpoch !== authEpoch) return;
        set({ profile, firestoreUnavailable: false, profileError: null, loading: false });
      } catch (profileErr: any) {
        if (get().user?.uid !== cred.user.uid && myEpoch !== authEpoch) return;
        const unavailable = isFirestoreUnavailableError(profileErr);
        set({
          profile: null,
          firestoreUnavailable: unavailable,
          profileError: unavailable
            ? 'Extended profile details are currently unavailable.'
            : profileErr?.message || 'Could not initialize profile details.',
          loading: false,
        });
      }
    } catch (err: any) {
      set({ loading: false, error: err?.message || 'Account creation failed.' });
    }
  },

  logout: async () => {
    if (!auth) return;
    authEpoch++;
    disconnectGoogleDocs();
    clearLastUiHint();
    clearScrollCache();
    syncRouteHash('projects', 'write');
    set({ loading: true, error: null, profileModalOpen: false, googleDriveConnected: false });
    try {
      await signOut(auth);
      set({
        user: null,
        profile: null,
        firestoreUnavailable: false,
        profileError: null,
        loading: false,
      });
    } catch (err: any) {
      set({ loading: false, error: err?.message || 'Sign-out failed.' });
    }
  },

  updateUserProfile: async (patch) => {
    const { user, profile } = get();
    if (!user) throw new Error('You must be signed in to update your profile.');
    if (!profile) throw new Error('Extended profile editing is currently unavailable.');
    const myEpoch = authEpoch;
    set({ loading: true, error: null });
    try {
      await saveUserProfilePatch(user.uid, patch);
      if (myEpoch !== authEpoch || get().user?.uid !== user.uid) return;
      set({ profile: { ...profile, ...patch }, loading: false });
    } catch (err: any) {
      if (myEpoch !== authEpoch || get().user?.uid !== user.uid) return;
      set({ loading: false, error: err?.message || 'Could not save profile changes.' });
      throw err;
    }
  },

  setProfileModalOpen: (open) => set({ profileModalOpen: open }),
  clearError: () => set({ error: null }),
}));
