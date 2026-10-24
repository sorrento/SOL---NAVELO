import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  User as FirebaseUser
} from 'firebase/auth';
import { auth, googleProvider, microsoftProvider } from '../config/firebase';
import { UserProfile, MOCK_USERS, DEV_ADMIN_EMAIL, ADMIN_EMAILS, isDevAdminEmail } from '../types/user';
import { userService } from '../services/userService';

interface AuthContextType {
  currentUser: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  isDev: boolean;
  isApproved: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithMicrosoft: () => Promise<void>;
  signOut: () => Promise<void>;
  // Soporte para impersonación de usuarios (Dev/Admin)
  isImpersonating: boolean;
  realUser: UserProfile | null;
  startImpersonation: (user: UserProfile) => void;
  stopImpersonation: () => void;
  // Opciones de desarrollo/mock
  isMockMode: boolean;
  setMockUser: (user: UserProfile) => void;
  toggleMockMode: (enable: boolean) => void;
  availableMockUsers: UserProfile[];
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Estado de impersonación
  const [impersonatedUser, setImpersonatedUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('ticketator_impersonated_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Soporte para simular perfiles en desarrollo
  const [isMockMode, setIsMockMode] = useState<boolean>(() => {
    return localStorage.getItem('ticketator_mock_mode') === 'true';
  });
  const [selectedMockUser, setSelectedMockUser] = useState<UserProfile>(() => {
    const savedId = localStorage.getItem('ticketator_mock_user_id');
    const found = MOCK_USERS.find(u => u.id === savedId);
    return found || MOCK_USERS[2]; // Default mock: Dev Admin (brain@npr.cl)
  });

  // Listener del estado de Firebase Auth
  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);

      if (user) {
        const userEmail = user.email || user.providerData?.[0]?.email || null;
        const userName = user.displayName || user.providerData?.[0]?.displayName || null;
        const userPhoto = user.photoURL || user.providerData?.[0]?.photoURL || null;

        try {
          // Sincronizar / crear usuario en Firestore
          const profile = await userService.syncAuthUser({
            uid: user.uid,
            email: userEmail,
            displayName: userName,
            photoURL: userPhoto
          });
          setCurrentUser(profile);

          // Escuchar cambios en vivo (ej: cuando el Dev aprueba la cuenta)
          if (unsubscribeProfile) unsubscribeProfile();
          unsubscribeProfile = userService.subscribeUserProfile(user.uid, (updated) => {
            if (updated) {
              setCurrentUser(updated);
            }
          });
        } catch (err) {
          console.error('Error sincronizando perfil de usuario:', err);
          // Fallback en memoria si falla la conexión con Firestore
          const isDevAdmin = (userEmail || '').toLowerCase() === DEV_ADMIN_EMAIL.toLowerCase();
          setCurrentUser({
            id: user.uid,
            email: userEmail || '',
            name: userName || userEmail?.split('@')[0] || 'Usuario',
            avatar: userPhoto || '👤',
            role: isDevAdmin ? 'dev' : 'user',
            status: isDevAdmin ? 'approved' : 'pending',
            companyName: isDevAdmin ? 'Ticketator Dev' : '',
            department: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        } finally {
          setLoading(false);
        }
      } else {
        if (unsubscribeProfile) {
          unsubscribeProfile();
          unsubscribeProfile = null;
        }
        setCurrentUser(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const signInWithGoogle = async () => {
    try {
      setLoading(true);
      // Garantizar persistencia local en el almacenamiento del navegador
      await setPersistence(auth, browserLocalPersistence);
      const res = await signInWithPopup(auth, googleProvider);
      if (res.user) {
        setFirebaseUser(res.user);
        const userEmail = res.user.email || res.user.providerData?.[0]?.email || null;
        const userName = res.user.displayName || res.user.providerData?.[0]?.displayName || null;
        const userPhoto = res.user.photoURL || res.user.providerData?.[0]?.photoURL || null;

        const profile = await userService.syncAuthUser({
          uid: res.user.uid,
          email: userEmail,
          displayName: userName,
          photoURL: userPhoto
        });
        setCurrentUser(profile);
      }
    } catch (error: any) {
      console.error('Error al iniciar sesión con Google:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const signInWithMicrosoft = async () => {
    try {
      setLoading(true);
      // Garantizar persistencia local en el almacenamiento del navegador
      await setPersistence(auth, browserLocalPersistence);
      const res = await signInWithPopup(auth, microsoftProvider);
      if (res.user) {
        setFirebaseUser(res.user);
        const userEmail = res.user.email || res.user.providerData?.[0]?.email || null;
        const userName = res.user.displayName || res.user.providerData?.[0]?.displayName || null;
        const userPhoto = res.user.photoURL || res.user.providerData?.[0]?.photoURL || null;

        const profile = await userService.syncAuthUser({
          uid: res.user.uid,
          email: userEmail,
          displayName: userName,
          photoURL: userPhoto
        });
        setCurrentUser(profile);
      }
    } catch (error: any) {
      console.error('Error al iniciar sesión con Microsoft:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    try {
      setLoading(true);
      // Desactivar modo simulado y limpiar almacenamiento local
      setIsMockMode(false);
      localStorage.removeItem('ticketator_mock_mode');
      localStorage.removeItem('ticketator_mock_user_id');
      // Limpiar impersonación
      setImpersonatedUser(null);
      localStorage.removeItem('ticketator_impersonated_user');

      await firebaseSignOut(auth);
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
    try {
      localStorage.setItem('ticketator_impersonated_user', JSON.stringify(user));
    } catch (err) {
      console.warn('No se pudo guardar la impersonación en localStorage:', err);
    }
  };

  const stopImpersonation = () => {
    setImpersonatedUser(null);
    localStorage.removeItem('ticketator_impersonated_user');
  };

  const toggleMockMode = (enable: boolean) => {
    setIsMockMode(enable);
    localStorage.setItem('ticketator_mock_mode', String(enable));
  };

  const setMockUser = (user: UserProfile) => {
    setSelectedMockUser(user);
    localStorage.setItem('ticketator_mock_user_id', user.id);
  };

  // Base user autenticado (real o mock)
  const baseUser = isMockMode ? selectedMockUser : currentUser;

  // Solo un dev/admin puede mantener o usar impersonación
  const baseIsDev = baseUser?.role === 'dev' || (baseUser?.email?.toLowerCase().trim() === DEV_ADMIN_EMAIL.toLowerCase().trim());
  const isImpersonating = Boolean(baseIsDev && impersonatedUser);

  // El usuario activo es el impersonado si corresponde, sino el base
  const activeUser = isImpersonating && impersonatedUser ? impersonatedUser : baseUser;
  const isDev = activeUser?.role === 'dev' || (activeUser?.email?.toLowerCase().trim() === DEV_ADMIN_EMAIL.toLowerCase().trim());
  const isApproved = activeUser?.status === 'approved';

  return (
    <AuthContext.Provider
      value={{
        currentUser: activeUser,
        firebaseUser,
        loading,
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
