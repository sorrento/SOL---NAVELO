// Firebase Client SDK configuration for Navelo (project: artbpo)
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAuth, GoogleAuthProvider, OAuthProvider } from 'firebase/auth';

const storageBucket = import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || 'navelo1';
const databaseId = import.meta.env?.VITE_FIREBASE_DATABASE_ID || 'navelo';

const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || 'artbpo.firebaseapp.com',
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || 'artbpo',
  storageBucket,
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || '531866499459',
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || ''
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Explicit connection to Firestore database 'navelo'
export const db = getFirestore(app, databaseId);

// Explicit connection to Storage bucket 'navelo1'
export const storage = getStorage(app, storageBucket.startsWith('gs://') ? storageBucket : `gs://${storageBucket}`);

// Autenticación de Firebase y Proveedores OAuth
export const auth = getAuth(app);

// Proveedor de Google
export const googleProvider = new GoogleAuthProvider();

// Proveedor de Microsoft (MS)
export const microsoftProvider = new OAuthProvider('microsoft.com');
microsoftProvider.addScope('email');
microsoftProvider.addScope('openid');
microsoftProvider.addScope('profile');
microsoftProvider.addScope('User.Read');

export const API_BASE_URL = (
  import.meta.env?.VITE_API_BASE_URL || 'https://ticketator-api-zlkwvwa5la-uc.a.run.app'
).replace(/\/+$/, '');

export const getApiUrl = (path: string): string =>
  `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

export async function getApiAuthHeaders(
  extraHeaders: Record<string, string> = {}
): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...extraHeaders };
  if (auth?.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    } catch (authErr) {
      console.warn('No se pudo obtener token de autenticación para API:', authErr);
    }
  }
  return headers;
}

export default app;

