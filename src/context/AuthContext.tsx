import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, MOCK_USERS } from '../types/user';

interface AuthContextType {
  currentUser: UserProfile;
  setCurrentUser: (user: UserProfile) => void;
  availableUsers: UserProfile[];
  isDev: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('ticketator_current_user_id');
    const found = MOCK_USERS.find(u => u.id === saved);
    return found || MOCK_USERS[0]; // Default: Usuario 1 (Ana García)
  });

  useEffect(() => {
    localStorage.setItem('ticketator_current_user_id', currentUser.id);
  }, [currentUser]);

  const isDev = currentUser.role === 'dev';

  return (
    <AuthContext.Provider value={{
      currentUser,
      setCurrentUser,
      availableUsers: MOCK_USERS,
      isDev
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  return context;
};
