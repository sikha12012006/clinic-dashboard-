import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.addScope('https://www.googleapis.com/auth/spreadsheets');
googleAuthProvider.setCustomParameters({
  prompt: 'select_account',
});

// Keep Google Workspace OAuth access token strictly in memory (never localStorage/sessionStorage).
let cachedSheetsAccessToken: string | null = null;

export const getSheetsAccessToken = (): string | null => cachedSheetsAccessToken;

export const signInWithGoogle = async (): Promise<{
  user: User;
  sheetsAccessToken: string | null;
}> => {
  const result = await signInWithPopup(auth, googleAuthProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedSheetsAccessToken = credential.accessToken;
  }
  return {
    user: result.user,
    sheetsAccessToken: cachedSheetsAccessToken,
  };
};

export const logOut = async (): Promise<void> => {
  cachedSheetsAccessToken = null;
  await signOut(auth);
};

export const subscribeToAuth = (callback: (user: User | null) => void) => {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedSheetsAccessToken = null;
    }
    callback(user);
  });
};

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
