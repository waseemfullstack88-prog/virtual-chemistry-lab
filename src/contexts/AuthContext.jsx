/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider, setAuthRememberMe } from '../firebase';
import { ensureProfile, subscribeCustomSalts, subscribeCustomAcids, subscribeCustomBases, fetchNotebookEntries, fetchProfileStats } from '../services/firestoreService';

const AuthContext = createContext(null);

function normalizeAuthError(code) {
  if (code === 'auth/email-already-in-use') return 'Email already in use';
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') return 'Wrong password';
  if (code === 'auth/user-not-found') return 'User not found';
  if (code === 'auth/weak-password') return 'Password should be at least 8 characters';
  return 'Authentication failed. Please try again.';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Cached collections and data states
  const [notebookEntries, setNotebookEntries] = useState([]);
  const [customSalts, setCustomSalts] = useState([]);
  const [customAcids, setCustomAcids] = useState([]);
  const [customBases, setCustomBases] = useState([]);
  const [profileStats, setProfileStats] = useState(null);

  const [loadingSalts, setLoadingSalts] = useState(false);
  const [loadingNotebook, setLoadingNotebook] = useState(false);
  const [loadingStats, setLoadingStats] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser || null);
      setAuthLoading(false);
      if (!firebaseUser) {
        setProfile(null);
        return;
      }
      try {
        const profile = await ensureProfile(firebaseUser, {
          name: firebaseUser.displayName || 'Student',
          email: firebaseUser.email || '',
          photoURL: firebaseUser.photoURL || ''
        });
        setProfile(profile);
      } catch (error) {
        console.error(error);
      }
    });
    return () => unsub();
  }, []);

  // Fetch collections independently upon successful login
  useEffect(() => {
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNotebookEntries([]);
      setCustomSalts([]);
      setCustomAcids([]);
      setCustomBases([]);
      setProfileStats(null);
      setLoadingSalts(false);
      setLoadingNotebook(false);
      setLoadingStats(false);
      return;
    }
    let isMounted = true;

    setLoadingSalts(true);
    const unsubscribeSalts = subscribeCustomSalts(
      user.uid,
      (salts) => {
        if (isMounted) {
          setCustomSalts(salts);
          setLoadingSalts(false);
        }
      },
      (error) => {
        console.error('Failed to subscribe to custom salts:', error);
        if (isMounted) setLoadingSalts(false);
      }
    );

    const unsubscribeAcids = subscribeCustomAcids(
      user.uid,
      (acids) => { if (isMounted) setCustomAcids(acids); },
      (error) => console.error('Failed to subscribe to custom acids:', error)
    );

    const unsubscribeBases = subscribeCustomBases(
      user.uid,
      (bases) => { if (isMounted) setCustomBases(bases); },
      (error) => console.error('Failed to subscribe to custom bases:', error)
    );

    setLoadingNotebook(true);
    fetchNotebookEntries(user.uid)
      .then((entries) => {
        if (isMounted) setNotebookEntries(entries);
      })
      .catch((error) => console.error('Failed to load notebook entries:', error))
      .finally(() => {
        if (isMounted) setLoadingNotebook(false);
      });

    setLoadingStats(true);
    fetchProfileStats(user.uid)
      .then((stats) => {
        if (isMounted) setProfileStats(stats);
      })
      .catch((error) => console.error('Failed to load profile stats:', error))
      .finally(() => {
        if (isMounted) setLoadingStats(false);
      });

    return () => {
      isMounted = false;
      unsubscribeSalts();
      unsubscribeAcids();
      unsubscribeBases();
    };
  }, [user]);

  const refreshProfileStats = useCallback(async () => {
    if (!user) return;
    try {
      const stats = await fetchProfileStats(user.uid);
      setProfileStats(stats);
    } catch (err) {
      console.error(err);
    }
  }, [user]);

  const value = useMemo(
    () => ({
      user,
      profile,
      setProfile,
      authLoading,
      notebookEntries,
      setNotebookEntries,
      customSalts,
      setCustomSalts,
      customAcids,
      setCustomAcids,
      customBases,
      setCustomBases,
      profileStats,
      setProfileStats,
      loadingSalts,
      loadingNotebook,
      loadingStats,
      refreshProfileStats,
      async signUp({ name, email, password, institution = '' }) {
        try {
          const credential = await createUserWithEmailAndPassword(auth, email, password);
          await updateProfile(credential.user, { displayName: name });
          await ensureProfile(credential.user, { name, institution });
          return { ok: true };
        } catch (error) {
          return { ok: false, message: normalizeAuthError(error.code) };
        }
      },
      async login({ email, password, remember }) {
        try {
          await setAuthRememberMe(Boolean(remember));
          await signInWithEmailAndPassword(auth, email, password);
          return { ok: true };
        } catch (error) {
          return { ok: false, message: normalizeAuthError(error.code) };
        }
      },
      async loginWithGoogle() {
        try {
          const credential = await signInWithPopup(auth, googleProvider);
          await ensureProfile(credential.user);
          return { ok: true };
        } catch (error) {
          return { ok: false, message: normalizeAuthError(error.code) };
        }
      },
      async forgotPassword(email) {
        try {
          await sendPasswordResetEmail(auth, email);
          return { ok: true };
        } catch (error) {
          return { ok: false, message: normalizeAuthError(error.code) };
        }
      },
      async logout() {
        await signOut(auth);
      },
    }),
    [user, profile, authLoading, notebookEntries, customSalts, customAcids, customBases, profileStats, loadingSalts, loadingNotebook, loadingStats, refreshProfileStats]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
