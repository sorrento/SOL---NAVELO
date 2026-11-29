import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, MOCK_USERS, DEV_ADMIN_EMAIL } from '../types/user';
import { authService, AuthSessionUser } from '../services/authService';

interface AuthContextType {
  currentUser: UserProfile | null;
  firebaseUser: AuthSessionUser | null;
  loading: boolean;
  profileSyncError: string | null;
  retryProfileSync: () => Promise<void>;
  isCaptain: boolean;
  isOwner: boolean;
  isTech: boolean;
  isFleetManager: boolean;
  isDev: boolean;
  isApproved: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithMicrosoft: () => Promise<void>;
  signOut: () => Promise<void>;
  // User impersonation (Owner/Tech)
  isImpersonating: boolean;
  realUser: UserProfile | null;
  startImpersonation: (user: UserProfile) => void;
  stopImpersonation: () => void;
  // Demo Role & Vessel Switcher
  isMockMode: boolean;
  setMockUser: (user: UserProfile) => void;
  toggleMockMode: (enable: boolean) => void;
  availableMockUsers: UserProfile[];
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<AuthSessionUser | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileSyncError, setProfileSyncError] = useState<string | null>(null);

  // Estado de impersonación
  const [impersonatedUser, setImpersonatedUser] = useState<UserProfile | null>(() =>
    authService.getImpersonatedUser()
  );

  // Soporte para simular perfiles en desarrollo
  const [isMockMode, setIsMockMode] = useState<boolean>(() => authService.getMockMode());
  const [selectedMockUser, setSelectedMockUser] = useState<UserProfile>(() =>
    authService.getSelectedMockUser()
  );

  // Listener del estado de autenticación
  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = authService.subscribeAuthState(async (user) => {
      setFirebaseUser(user);

      if (user) {
        try {
          setProfileSyncError(null);
          const profile = await authService.syncUserProfile(user);
          setCurrentUser(profile);

          // Escuchar cambios en vivo (ej: cuando el Dev aprueba la cuenta)
          if (unsubscribeProfile) unsubscribeProfile();
          unsubscribeProfile = authService.subscribeUserProfile(user.uid, (updated) => {
            if (updated) {
              setCurrentUser(updated);
            }
          });
        } catch (err: any) {
          console.error('Error sincronizando perfil de usuario:', err);
          setCurrentUser(null);
          setProfileSyncError(
            err?.message || 'No se pudo sincronizar tu perfil de usuario con Firestore.'
          );
        } finally {
          setLoading(false);
        }
      } else {
        if (unsubscribeProfile) {
          unsubscribeProfile();
          unsubscribeProfile = null;
        }
        setProfileSyncError(null);
        setCurrentUser(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const retryProfileSync = async () => {
    if (!firebaseUser) return;
    try {
      setLoading(true);
      setProfileSyncError(null);
      const profile = await authService.syncUserProfile(firebaseUser);
      setCurrentUser(profile);
    } catch (err: any) {
      console.error('Error reintentando sincronización de perfil:', err);
      setCurrentUser(null);
      setProfileSyncError(
        err?.message || 'No se pudo sincronizar tu perfil de usuario con Firestore.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleProviderSignIn = async (
    signInFn: () => ReturnType<typeof authService.signInWithGoogle>,
    providerLabel: string
  ) => {
    try {
      setLoading(true);
      setProfileSyncError(null);
      const result = await signInFn();
      if (result) {
        setFirebaseUser(result.sessionUser);
        setCurrentUser(result.profile);
      }
    } catch (error: any) {
      console.error(`Error al iniciar sesión con ${providerLabel}:`, error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = () => handleProviderSignIn(authService.signInWithGoogle, 'Google');

  const signInWithMicrosoft = () =>
    handleProviderSignIn(authService.signInWithMicrosoft, 'Microsoft');

  const signOut = async () => {
    try {
      setLoading(true);
      setIsMockMode(false);
      setImpersonatedUser(null);
      await authService.signOut();
      setCurrentUser(null);
      setFirebaseUser(null);
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
    } finally {
      setLoading(false);
    }
  };

  const startImpersonation = (user: UserProfile) => {
    setImpersonatedUser(user);
    authService.saveImpersonatedUser(user);
  };

  const stopImpersonation = () => {
    setImpersonatedUser(null);
    authService.clearImpersonatedUser();
  };

  const toggleMockMode = (enable: boolean) => {
    setIsMockMode(enable);
    authService.setMockMode(enable);
  };

  const setMockUser = (user: UserProfile) => {
    setSelectedMockUser(user);
    authService.saveSelectedMockUserId(user.id);
  };

  // Base authenticated user (real or demo)
  const baseUser = isMockMode ? selectedMockUser : currentUser;

  const baseIsFleetManager =
    baseUser?.role === 'owner' ||
    baseUser?.role === 'tech' ||
    baseUser?.email?.toLowerCase().trim() === DEV_ADMIN_EMAIL.toLowerCase().trim();
  const isImpersonating = Boolean(baseIsFleetManager && impersonatedUser);

  const activeUser = isImpersonating && impersonatedUser ? impersonatedUser : baseUser;
  const isCaptain = activeUser?.role === 'captain';
  const isOwner = activeUser?.role === 'owner';
  const isTech = activeUser?.role === 'tech';
  const isFleetManager = isOwner || isTech;
  const isDev = Boolean(isFleetManager);
  const isApproved = activeUser?.status === 'approved';

  return (
    <AuthContext.Provider
      value={{
        currentUser: activeUser,
        firebaseUser,
        loading,
        profileSyncError,
        retryProfileSync,
        isCaptain: Boolean(isCaptain),
        isOwner: Boolean(isOwner),
        isTech: Boolean(isTech),
        isFleetManager: Boolean(isFleetManager),
        isDev: Boolean(isDev),
        isApproved: Boolean(isApproved),
        signInWithGoogle,
        signInWithMicrosoft,
        signOut,
        isImpersonating,
        realUser: baseUser,
        startImpersonation,
        stopImpersonation,
        isMockMode,
        setMockUser,
        toggleMockMode,
        availableMockUsers: MOCK_USERS
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  return context;
};
