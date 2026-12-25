import { User } from 'firebase/auth';
import {
  Timestamp,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

export const FILMMAKER_ROLES = [
  'Writer',
  'Director',
  'Producer',
  'Line Producer',
  'Showrunner',
  'AD',
  'DP',
  'Editor',
  'Crew',
  'Actor',
  'Other',
] as const;

export type FilmmakerRole = (typeof FILMMAKER_ROLES)[number];

export interface CineCoreUserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  role: FilmmakerRole;
  studioName: string;
  phone: string;
  location: string;
  bio: string;
  preferredTheme: 'daylight' | 'darkroom';
  preferredLanguage: string;
  defaultCurrency: string;
  providerIds: string[];
  onboardingCompleted: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  lastLoginAt?: Timestamp | null;
}

export async function ensureUserProfile(user: User): Promise<CineCoreUserProfile> {
  const fallback: CineCoreUserProfile = {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || user.email?.split('@')[0] || 'Filmmaker',
    photoURL: user.photoURL || null,
    role: 'Writer',
    studioName: '',
    phone: '',
    location: '',
    bio: '',
    preferredTheme: 'daylight',
    preferredLanguage: 'en-US',
    defaultCurrency: 'USD',
    providerIds: user.providerData.map((p) => p.providerId).slice(0, 10),
    onboardingCompleted: false,
  };

  if (!db) return fallback;

  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    const newDoc = {
      ...fallback,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    };
    await setDoc(ref, newDoc);
    return fallback;
  }

  const existing = snap.data() as CineCoreUserProfile;
  await updateDoc(ref, {
    lastLoginAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    providerIds: user.providerData.map((p) => p.providerId).slice(0, 10),
    ...(user.photoURL && !existing.photoURL ? { photoURL: user.photoURL } : {}),
  });

  return {
    ...fallback,
    ...existing,
    uid: user.uid,
  };
}

export async function saveUserProfilePatch(
  uid: string,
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
): Promise<void> {
  if (!db) throw new Error('Firestore is not configured.');
  const ref = doc(db, 'users', uid);
  await updateDoc(ref, {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}
