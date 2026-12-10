import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, testConnection } from '../lib/firebase';
import { FIELD_LIMITS } from '../lib/validation';
import type { UserProfile, UserRole } from '../types/models';

const BOOTSTRAPPED_ADMIN_EMAIL = 'kaitesiangel61@gmail.com';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  role: UserRole;
  authLoading: boolean;
  isVerifiedUser: boolean;
  needsVerification: boolean;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; needsVerification?: boolean; error?: string }>;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  signUp: (displayName: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  resetPassword: (email: string) => Promise<{ ok: boolean; message: string }>;
  resendVerification: () => Promise<{ ok: boolean; message: string }>;
  refreshVerification: () => Promise<boolean>;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapAuthError(code: string | undefined, mode: 'login' | 'signup' | 'reset' | 'google'): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      // Never disclose whether an email exists on login
      return 'The email or password you entered is incorrect. Please check and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists. Please sign in or reset your password.';
    case 'auth/weak-password':
      return 'Please choose a stronger password with at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts were made. Please wait a few minutes and try again.';
    case 'auth/operation-not-allowed':
      return mode === 'signup'
        ? 'Email/password registration is not enabled in Firebase Authentication yet. Please use "Sign up with Google" above or enable Email/Password in the Firebase Console.'
        : 'Email/password sign-in is not enabled yet in Firebase Authentication. Please sign in with Google or enable Email/Password in the Firebase Console.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to authentication. Please check your connection and try again.';
    default:
      if (mode === 'reset') {
        return 'Unable to process your reset request right now. Please try again.';
      }
      if (mode === 'google') {
        return 'Google sign-in could not be completed. Please try again.';
      }
      return 'Authentication could not be completed. Please try again.';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [verificationNonce, setVerificationNonce] = useState(0);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      setFirebaseUser(user);

      if (!user) {
        setProfile(null);
        setAuthLoading(false);
        return;
      }

      if (!user.emailVerified) {
        setProfile(null);
        setAuthLoading(false);
        return;
      }

      const userRef = doc(db, 'users', user.uid);
      const userPath = `users/${user.uid}`;

      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const fallbackName = (user.displayName || user.email?.split('@')[0] || 'Member').slice(
            0,
            FIELD_LIMITS.USER_DISPLAY_NAME_MAX
          );
          const initialRole: UserRole =
            user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL ? 'admin' : 'contributor';

          await setDoc(userRef, {
            displayName: fallbackName,
            email: (user.email || '').slice(0, FIELD_LIMITS.USER_EMAIL_MAX),
            role: initialRole,
            createdAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, userPath);
      }

      unsubscribeProfile = onSnapshot(
        userRef,
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();
            setProfile({
              uid: snapshot.id,
              displayName: String(data.displayName || 'Member'),
              email: data.email ? String(data.email) : user.email ?? undefined,
              role: (data.role as UserRole) || 'contributor',
              createdAt: data.createdAt as Timestamp,
              updatedAt: data.updatedAt as Timestamp | undefined,
            });
          } else {
            setProfile(null);
          }
          setAuthLoading(false);
        },
        (error) => {
          setAuthLoading(false);
          handleFirestoreError(error, OperationType.GET, userPath);
        }
      );
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, [verificationNonce]);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      await credential.user.reload();
      if (!credential.user.emailVerified) {
        setFirebaseUser(auth.currentUser);
        return {
          ok: false,
          needsVerification: true,
          error:
            'Your email address has not been verified yet. Please check your inbox for the verification link before continuing.',
        };
      }
      setVerificationNonce((n) => n + 1);
      return { ok: true };
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      return { ok: false, error: mapAuthError(code, 'login') };
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      setVerificationNonce((n) => n + 1);
      return { ok: true };
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      return { ok: false, error: mapAuthError(code, 'google') };
    }
  }, []);

  const signUp = useCallback(async (displayName: string, email: string, password: string) => {
    const cleanName = displayName.trim().slice(0, FIELD_LIMITS.USER_DISPLAY_NAME_MAX);
    if (cleanName.length < FIELD_LIMITS.USER_DISPLAY_NAME_MIN) {
      return { ok: false, error: 'Please enter your display name.' };
    }

    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(credential.user, { displayName: cleanName });
      await sendEmailVerification(credential.user);
      setFirebaseUser(auth.currentUser);
      return { ok: true };
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      return { ok: false, error: mapAuthError(code, 'signup') };
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/invalid-email') {
        return { ok: false, message: 'Please enter a valid email address.' };
      }
      if (code === 'auth/operation-not-allowed') {
        return { ok: false, message: mapAuthError(code, 'reset') };
      }
      // Do not reveal whether the email exists
    }
    return {
      ok: true,
      message: 'If an account matches that email address, a password reset link has been sent.',
    };
  }, []);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) {
      return { ok: false, message: 'Please sign in first to resend the verification email.' };
    }
    try {
      await sendEmailVerification(auth.currentUser);
      return {
        ok: true,
        message: 'Verification email sent. Please check your inbox and spam folder.',
      };
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      return { ok: false, message: mapAuthError(code, 'login') };
    }
  }, []);

  const refreshVerification = useCallback(async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const verified = Boolean(auth.currentUser.emailVerified);
    setFirebaseUser(auth.currentUser);
    if (verified) {
      setVerificationNonce((n) => n + 1);
    }
    return verified;
  }, []);

  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setFirebaseUser(auth.currentUser);
    setVerificationNonce((n) => n + 1);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setProfile(null);
  }, []);

  const isVerifiedUser = Boolean(firebaseUser && firebaseUser.emailVerified);
  const needsVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);
  const role: UserRole = isVerifiedUser ? profile?.role ?? 'contributor' : 'visitor';

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        role,
        authLoading,
        isVerifiedUser,
        needsVerification,
        signIn,
        signInWithGoogle,
        signUp,
        resetPassword,
        resendVerification,
        refreshVerification,
        refreshUser,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
