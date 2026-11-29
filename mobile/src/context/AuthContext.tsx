import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from 'react';
import { AuthStorage, StoredAuthSession, UserSession } from '@/services/authStorage';

interface AuthContextType {
  session: StoredAuthSession | null;
  isLoading: boolean;
  signIn: (params: {
    accessToken: string;
    refreshToken: string;
    user: UserSession;
  }) => Promise<StoredAuthSession>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredAuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    AuthStorage.getSession()
      .then((stored) => {
        if (mounted) {
          setSession(stored);
        }
      })
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  const signIn = useCallback(
    async (params: {
      accessToken: string;
      refreshToken: string;
      user: UserSession;
    }) => {
      const saved = await AuthStorage.saveAuthSession(params);
      setSession(saved);
      return saved;
    },
    []
  );

  const logout = useCallback(async () => {
    await AuthStorage.clearSession();
    setSession(null);
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({
      session,
      isLoading,
      signIn,
      logout,
    }),
    [session, isLoading, signIn, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
