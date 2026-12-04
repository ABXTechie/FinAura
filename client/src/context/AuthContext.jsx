import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onIdTokenChanged, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';
import { auth, provider, firebaseConfigured, devAuthEnabled } from '@/lib/firebase';
import { api, setTokenGetter, unwrap } from '@/lib/api';

const AuthContext = createContext(null);
const DEV_KEY = 'finaura-dev-session';

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [devSession, setDevSession] = useState(() => (devAuthEnabled ? localStorage.getItem(DEV_KEY) : null));
  const [profile, setProfile] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | signed-out | signed-in
  const [error, setError] = useState(null);

  // Token source for every API call
  useEffect(() => {
    setTokenGetter(async () => {
      if (devSession) return `dev:${devSession}`;
      if (auth?.currentUser) return auth.currentUser.getIdToken();
      return null;
    });
  }, [devSession]);

  const establishSession = useCallback(async () => {
    try {
      const data = await unwrap(api.post('/auth/session'));
      setProfile(data.user);
      setStatus('signed-in');
      setError(null);
      return data;
    } catch (e) {
      setError(e.message);
      setStatus('signed-out');
      throw e;
    }
  }, []);

  useEffect(() => {
    if (devSession) {
      establishSession().catch(() => {});
      return undefined;
    }
    if (!firebaseConfigured) {
      setStatus('signed-out');
      return undefined;
    }
    return onIdTokenChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setStatus('signed-out');
        return;
      }
      setStatus((s) => (s === 'signed-in' ? s : 'loading'));
      establishSession().catch(() => {});
    });
  }, [devSession, establishSession]);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    if (!firebaseConfigured) throw new Error('Google sign-in is not configured for this deployment.');
    try {
      await signInWithPopup(auth, provider);
    } catch (e) {
      const msg = e.code === 'auth/popup-closed-by-user' ? 'Sign-in was cancelled.' : e.code === 'auth/popup-blocked' ? 'Your browser blocked the sign-in popup. Allow popups and try again.' : 'Google sign-in failed. Please try again.';
      setError(msg);
      throw new Error(msg);
    }
  }, []);

  const signInDev = useCallback(() => {
    if (!devAuthEnabled) return;
    localStorage.setItem(DEV_KEY, 'developer');
    setStatus('loading');
    setDevSession('developer');
  }, []);

  const signOut = useCallback(async () => {
    localStorage.removeItem(DEV_KEY);
    setDevSession(null);
    setProfile(null);
    setStatus('signed-out');
    if (auth?.currentUser) await fbSignOut(auth);
  }, []);

  const value = useMemo(
    () => ({
      status,
      user: profile,
      firebaseUser,
      isDev: Boolean(devSession),
      error,
      setProfile,
      signInWithGoogle,
      signInDev,
      signOut,
      firebaseConfigured,
      devAuthEnabled,
    }),
    [status, profile, firebaseUser, devSession, error, signInWithGoogle, signInDev, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
