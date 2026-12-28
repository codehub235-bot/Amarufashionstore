import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, isUserAdminEmail, OperationType } from '../firebase';
import type {
  PreferredSize,
  Product,
  UserPrivateInfo,
  UserProfile,
  WishlistItem,
} from '../types';
import { VALIDATION } from '../types';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  wishlist: WishlistItem[];
  isAdmin: boolean;
  authLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateAccountProfile: (data: {
    displayName: string;
    preferredSize: PreferredSize;
    stylePreference: string;
    city: string;
    notificationsEnabled: boolean;
    phone: string;
    address: string;
    postalCode: string;
  }) => Promise<void>;
  toggleWishlist: (product: Product) => Promise<void>;
  refreshUserData: () => Promise<void>;
  toast: ToastMessage | null;
  notify: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [authLoading, setAuthLoading] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const syncInFlightRef = useRef<Map<string, Promise<void>>>(new Map());

  const notify = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const isAdmin = Boolean(user && isUserAdminEmail(user.email, user.emailVerified));

  const syncUserRecord = useCallback((firebaseUser: User): Promise<void> => {
    const uid = firebaseUser.uid;
    const existingPromise = syncInFlightRef.current.get(uid);
    if (existingPromise) {
      return existingPromise;
    }

    const run = async () => {
      const userRef = doc(db, 'users', uid);
      const privateRef = doc(db, 'users', uid, 'private', 'info');
      const adminFlag = isUserAdminEmail(firebaseUser.email, firebaseUser.emailVerified);
      const safeDisplayName = (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Amaru Member')
        .trim()
        .slice(0, VALIDATION.DISPLAY_NAME_MAX);
      const safePhoto = (firebaseUser.photoURL || '').slice(0, VALIDATION.URL_MAX);
      const safeEmail = (firebaseUser.email || '').slice(0, VALIDATION.EMAIL_MAX);

      let step = 'get-token';
      try {
        // Ensure Firebase Auth ID token is ready before Firestore evaluates rules
        await firebaseUser.getIdToken();

        step = 'read-docs';
        const [profileSnap, privateSnap, wishlistSnap] = await Promise.all([
          getDoc(userRef),
          getDoc(privateRef),
          getDocs(query(collection(db, 'users', uid, 'wishlist'), limit(50))),
        ]);

        const needsProfileCreate = !profileSnap.exists();
        const needsPrivateCreate = !privateSnap.exists();

        if ((needsProfileCreate || needsPrivateCreate) && firebaseUser.emailVerified) {
          step = 'create-missing-docs';
          const batch = writeBatch(db);
          if (needsProfileCreate) {
            batch.set(userRef, {
              uid,
              displayName: safeDisplayName,
              photoURL: safePhoto,
              preferredSize: 'Unset',
              stylePreference: '',
              city: '',
              notificationsEnabled: true,
              role: adminFlag ? 'admin' : 'customer',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          if (needsPrivateCreate) {
            batch.set(privateRef, {
              uid,
              email: safeEmail,
              phone: '',
              address: '',
              postalCode: '',
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();

          step = 'reread-created';
          const [latestProfile, latestPrivate] = await Promise.all([
            needsProfileCreate ? getDoc(userRef) : Promise.resolve(profileSnap),
            needsPrivateCreate ? getDoc(privateRef) : Promise.resolve(privateSnap),
          ]);
          setProfile(latestProfile.exists() ? (latestProfile.data() as UserProfile) : null);
          setPrivateInfo(latestPrivate.exists() ? (latestPrivate.data() as UserPrivateInfo) : null);
        } else {
          setProfile(profileSnap.exists() ? (profileSnap.data() as UserProfile) : null);
          setPrivateInfo(privateSnap.exists() ? (privateSnap.data() as UserPrivateInfo) : null);
          if ((needsProfileCreate || needsPrivateCreate) && !firebaseUser.emailVerified) {
            notify('Please verify your email address before saving profile details.', 'info');
          }
        }

        setWishlist(wishlistSnap.docs.map((d) => d.data() as WishlistItem));
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Error synchronizing user account (${step}):`, message);
        notify('Could not sync your account profile. Please try signing in again.', 'error');
      } finally {
        syncInFlightRef.current.delete(uid);
      }
    };

    const promise = run();
    syncInFlightRef.current.set(uid, promise);
    return promise;
  }, [notify]);

  const refreshUserData = useCallback(async () => {
    if (!auth.currentUser) return;
    await syncUserRecord(auth.currentUser);
  }, [syncUserRecord]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await syncUserRecord(firebaseUser);
      } else {
        setProfile(null);
        setPrivateInfo(null);
        setWishlist([]);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [syncUserRecord]);

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await syncUserRecord(result.user);
      notify(`Welcome to Amaru, ${result.user.displayName || 'Member'}.`, 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sign-in cancelled or failed.';
      if (!message.includes('popup-closed-by-user')) {
        notify('Unable to sign in with Google. Please allow pop-ups and try again.', 'error');
      }
    } finally {
      setAuthLoading(false);
    }
  }, [notify, syncUserRecord]);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      notify('You have signed out.', 'info');
    } catch {
      notify('Unable to sign out. Please try again.', 'error');
    }
  }, [notify]);

  const updateAccountProfile = useCallback(
    async (data: {
      displayName: string;
      preferredSize: PreferredSize;
      stylePreference: string;
      city: string;
      notificationsEnabled: boolean;
      phone: string;
      address: string;
      postalCode: string;
    }) => {
      if (!user) throw new Error('Not signed in');
      const uid = user.uid;
      const cleanName = data.displayName.trim().slice(0, VALIDATION.DISPLAY_NAME_MAX);
      if (!cleanName) {
        notify('Display name is required.', 'error');
        return;
      }

      const userRef = doc(db, 'users', uid);
      const privateRef = doc(db, 'users', uid, 'private', 'info');

      try {
        await updateDoc(userRef, {
          displayName: cleanName,
          preferredSize: data.preferredSize,
          stylePreference: data.stylePreference.trim().slice(0, 80),
          city: data.city.trim().slice(0, 100),
          notificationsEnabled: Boolean(data.notificationsEnabled),
          updatedAt: serverTimestamp(),
        });

        if (privateInfo) {
          await updateDoc(privateRef, {
            email: (user.email || '').slice(0, VALIDATION.EMAIL_MAX),
            phone: data.phone.trim().slice(0, VALIDATION.PHONE_MAX),
            address: data.address.trim().slice(0, VALIDATION.ADDRESS_MAX),
            postalCode: data.postalCode.trim().slice(0, VALIDATION.POSTAL_MAX),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(privateRef, {
            uid,
            email: (user.email || '').slice(0, VALIDATION.EMAIL_MAX),
            phone: data.phone.trim().slice(0, VALIDATION.PHONE_MAX),
            address: data.address.trim().slice(0, VALIDATION.ADDRESS_MAX),
            postalCode: data.postalCode.trim().slice(0, VALIDATION.POSTAL_MAX),
            updatedAt: serverTimestamp(),
          });
        }

        await refreshUserData();
        notify('Account preferences saved to cloud.', 'success');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [user, privateInfo, notify, refreshUserData]
  );

  const toggleWishlist = useCallback(
    async (product: Product) => {
      if (!user) {
        notify('Sign in with Google to save pieces to your wishlist.', 'info');
        return;
      }
      const uid = user.uid;
      const productId = product.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
      const itemRef = doc(db, 'users', uid, 'wishlist', productId);
      const exists = wishlist.some((w) => w.productId === productId);

      try {
        if (exists) {
          await deleteDoc(itemRef);
          setWishlist((prev) => prev.filter((w) => w.productId !== productId));
          notify(`Removed ${product.title} from wishlist.`, 'info');
        } else {
          await setDoc(itemRef, {
            productId,
            userId: uid,
            title: product.title.slice(0, VALIDATION.TITLE_MAX),
            price: Number(product.price),
            imageUrl: (product.imageUrl || '').slice(0, VALIDATION.URL_MAX),
            category: product.category.slice(0, 60),
            createdAt: serverTimestamp(),
          });
          const snap = await getDocs(queryLimitWishlist(uid));
          setWishlist(snap.docs.map((d) => d.data() as WishlistItem));
          notify(`Saved ${product.title} to wishlist.`, 'success');
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/wishlist/${productId}`);
      }
    },
    [user, wishlist, notify]
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        privateInfo,
        wishlist,
        isAdmin,
        authLoading,
        signInWithGoogle,
        signOutUser,
        updateAccountProfile,
        toggleWishlist,
        refreshUserData,
        toast,
        notify,
        dismissToast,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

function queryLimitWishlist(uid: string) {
  return query(collection(db, 'users', uid, 'wishlist'), limit(50));
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
