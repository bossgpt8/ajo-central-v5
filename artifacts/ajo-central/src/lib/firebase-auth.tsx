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
  hasSignedInBefore: boolean;
  refreshUser: () => Promise<User | null>;
};

const AuthContext = createContext<AuthState | null>(null);
const SIGNED_IN_BEFORE_KEY = 'ajo-central:has-signed-in-before';

function readSignedInHistory(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(SIGNED_IN_BEFORE_KEY) === 'true';
  } catch {
    return false;
  }
}

function rememberSignIn(): void {
  try {
    window.localStorage.setItem(SIGNED_IN_BEFORE_KEY, 'true');
  } catch {
    // Firebase still owns the authentication session; this flag only selects first-run onboarding.
  }
}

export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasSignedInBefore, setHasSignedInBefore] = useState(readSignedInHistory);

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
      if (next) {
        rememberSignIn();
        setHasSignedInBefore(true);
      }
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
    <AuthContext.Provider value={{ user, loading, configured: firebaseConfigured, hasSignedInBefore, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useFirebaseAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error('FirebaseAuthProvider is missing');
  return value;
}
