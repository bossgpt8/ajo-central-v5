import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { setAuthTokenGetter } from '@workspace/api-client-react';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseConfigured = Object.values(config).every(
  (value) => typeof value === 'string' && value.trim().length > 0,
);

export const firebaseAuth = firebaseConfigured
  ? getAuth(getApps().find((app) => app.name === 'ajo-central-web') ?? initializeApp(config, 'ajo-central-web'))
  : null;

type AuthState = {
  user: User | null;
  loading: boolean;
  configured: boolean;
  refreshUser: () => Promise<User | null>;
};

const AuthContext = createContext<AuthState | null>(null);

export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseAuth) {
      setAuthTokenGetter(null);
      setLoading(false);
      return;
    }
    setAuthTokenGetter(() => {
      const current = firebaseAuth.currentUser;
      return current?.emailVerified ? current.getIdToken() : null;
    });
    const unsubscribe = onAuthStateChanged(firebaseAuth, (next) => {
      setUser(next);
      setLoading(false);
    }, () => {
      setUser(null);
      setLoading(false);
    });
    return () => {
      unsubscribe();
      setAuthTokenGetter(null);
    };
  }, []);

  const refreshUser = async () => {
    const current = firebaseAuth?.currentUser;
    if (!current) {
      setUser(null);
      return null;
    }
    await current.reload();
    const refreshed = firebaseAuth?.currentUser ?? null;
    setUser(refreshed);
    return refreshed;
  };

  return (
    <AuthContext.Provider value={{ user, loading, configured: firebaseConfigured, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useFirebaseAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error('FirebaseAuthProvider is missing');
  return value;
}
