import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';

// Web app's Firebase configuration for VaniVyapar
const firebaseConfig = {
  apiKey: 'AIzaSyBJOxBeLU2Spqew1Ucn-cleR6N298gafo0',
  authDomain: 'vani-vyapar-c04c9.firebaseapp.com',
  projectId: 'vani-vyapar-c04c9',
  storageBucket: 'vani-vyapar-c04c9.firebasestorage.app',
  messagingSenderId: '56340270964',
  appId: '1:56340270964:web:97a3b2863c68a210fc6621',
  measurementId: 'G-06PG8XQ538',
};

// Prevent duplicate app initialization on Vite HMR reloads
export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
export const googleAuthProvider = new GoogleAuthProvider();

// Initialize Analytics only in supported browser contexts so offline mode & ad-blockers never throw
export const firebaseAnalyticsPromise: Promise<Analytics | null> =
  typeof window !== 'undefined'
    ? isSupported()
        .then((supported) => (supported ? getAnalytics(firebaseApp) : null))
        .catch(() => null)
    : Promise.resolve(null);
