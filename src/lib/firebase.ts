import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, GoogleAuthProvider, getAuth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let dbPromise: Promise<Firestore | null> | null = null;
let googleProvider: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  googleProvider = new GoogleAuthProvider();
  // Request Drive `drive.file` scope right at sign-in so CineCore can store and sync
  // its own documents & folders inside Google Drive/Docs (never unrelated private files).
  googleProvider.addScope('https://www.googleapis.com/auth/drive.file');
  googleProvider.setCustomParameters({ prompt: 'select_account' });
}

/** Lazy-load Cloud Firestore so the ~495 KB Firestore SDK never delays initial page load. */
export function getLazyFirestore(): Promise<Firestore | null> {
  if (!app) return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = import('firebase/firestore')
      .then((mod) => mod.getFirestore(app!))
      .catch(() => null);
  }
  return dbPromise;
}

export { app, auth, googleProvider, firebaseConfig };
