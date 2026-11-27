import {
  AuthProvider as FirebaseAuthProvider,
  User as FirebaseUser,
  browserLocalPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut as firebaseSignOut
} from 'firebase/auth';
import { auth, googleProvider, microsoftProvider } from '../config/firebase';
import { DEV_ADMIN_EMAIL, MOCK_USERS, UserProfile } from '../types/user';
import { userService } from './userService';

export interface AuthSessionUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

const STORAGE_KEYS = {
  impersonatedUser: 'ticketator_impersonated_user',
  mockMode: 'ticketator_mock_mode',
  mockUserId: 'ticketator_mock_user_id'
} as const;

function toAuthSessionUser(user: FirebaseUser): AuthSessionUser {
  return {
    uid: user.uid,
    email: user.email || user.providerData?.[0]?.email || null,
    displayName: user.displayName || user.providerData?.[0]?.displayName || null,
    photoURL: user.photoURL || user.providerData?.[0]?.photoURL || null
  };
}

async function signInWithProvider(
  provider: FirebaseAuthProvider
): Promise<{ sessionUser: AuthSessionUser; profile: UserProfile } | null> {
  await setPersistence(auth, browserLocalPersistence);
  const res = await signInWithPopup(auth, provider);
  if (!res.user) return null;

  const sessionUser = toAuthSessionUser(res.user);
  const profile = await userService.syncAuthUser({
    uid: sessionUser.uid,
    email: sessionUser.email,
    displayName: sessionUser.displayName,
    photoURL: sessionUser.photoURL
  });

  return { sessionUser, profile };
}

export const authService = {
  subscribeAuthState(callback: (user: AuthSessionUser | null) => void): () => void {
    return onAuthStateChanged(auth, (user) => {
      callback(user ? toAuthSessionUser(user) : null);
    });
  },

  async syncUserProfile(sessionUser: AuthSessionUser): Promise<UserProfile> {
    return userService.syncAuthUser({
      uid: sessionUser.uid,
      email: sessionUser.email,
      displayName: sessionUser.displayName,
      photoURL: sessionUser.photoURL
    });
  },

  subscribeUserProfile(uid: string, callback: (profile: UserProfile | null) => void): () => void {
    return userService.subscribeUserProfile(uid, callback);
  },

  buildFallbackProfile(sessionUser: AuthSessionUser): UserProfile {
    const isDevAdmin = (sessionUser.email || '').toLowerCase() === DEV_ADMIN_EMAIL.toLowerCase();
    return {
      id: sessionUser.uid,
      email: sessionUser.email || '',
      name: sessionUser.displayName || sessionUser.email?.split('@')[0] || 'Usuario',
      avatar: sessionUser.photoURL || '👤',
      role: isDevAdmin ? 'dev' : 'user',
      status: isDevAdmin ? 'approved' : 'pending',
      companyName: isDevAdmin ? 'Ticketator Dev' : '',
      department: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  },

  signInWithGoogle() {
    return signInWithProvider(googleProvider);
  },

  signInWithMicrosoft() {
    return signInWithProvider(microsoftProvider);
  },

  async signOut(): Promise<void> {
    this.clearLocalAuthState();
    await firebaseSignOut(auth);
  },

  getImpersonatedUser(): UserProfile | null {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.impersonatedUser);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  },

  saveImpersonatedUser(user: UserProfile): void {
    try {
      localStorage.setItem(STORAGE_KEYS.impersonatedUser, JSON.stringify(user));
    } catch (err) {
      console.warn('No se pudo guardar la impersonación en localStorage:', err);
    }
  },

  clearImpersonatedUser(): void {
    localStorage.removeItem(STORAGE_KEYS.impersonatedUser);
  },

  getMockMode(): boolean {
    return localStorage.getItem(STORAGE_KEYS.mockMode) === 'true';
  },

  setMockMode(enable: boolean): void {
    localStorage.setItem(STORAGE_KEYS.mockMode, String(enable));
  },

  getSelectedMockUser(): UserProfile {
    const savedId = localStorage.getItem(STORAGE_KEYS.mockUserId);
    const found = MOCK_USERS.find((u) => u.id === savedId);
    return found || MOCK_USERS[2]; // Default mock: Dev Admin (brain@npr.cl)
  },

  saveSelectedMockUserId(userId: string): void {
    localStorage.setItem(STORAGE_KEYS.mockUserId, userId);
  },

  clearLocalAuthState(): void {
    localStorage.removeItem(STORAGE_KEYS.mockMode);
    localStorage.removeItem(STORAGE_KEYS.mockUserId);
    localStorage.removeItem(STORAGE_KEYS.impersonatedUser);
  }
};
