import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured, requestFcmToken } from '../firebase';

const AuthContext = createContext(null);

function generateReferralCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `AQUA-${suffix}`;
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return undefined;
    }

    let unsubscribeUserDoc = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeUserDoc) {
        unsubscribeUserDoc();
        unsubscribeUserDoc = null;
      }

      if (!user) {
        setCurrentUser(null);
        setUserProfile(null);
        setLoading(false);
        return;
      }

      setCurrentUser(user);
      const userRef = doc(db, 'users', user.uid);

      unsubscribeUserDoc = onSnapshot(
        userRef,
        (snapshot) => {
          if (snapshot.exists()) {
            setUserProfile(snapshot.data());
          } else {
            setUserProfile(null);
          }
          setLoading(false);
        },
        (error) => {
          console.error('Error listening to user profile:', error);
          setLoading(false);
        }
      );

      // Best-effort FCM token sync
      try {
        const token = await requestFcmToken();
        if (token) {
          await updateDoc(userRef, { fcmToken: token }).catch(() => {});
        }
      } catch {
        // ignore FCM failures
      }
    });

    return () => {
      if (unsubscribeUserDoc) unsubscribeUserDoc();
      unsubscribeAuth();
    };
  }, []);

  const signup = async ({ name, email, phone, password, role }) => {
    if (!isFirebaseConfigured) {
      throw new Error('Firebase is not configured. Please add your keys to .env.');
    }

    const normalizedRole = role === 'Dealer' ? 'Dealer' : 'Customer';
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const uid = credential.user.uid;

    const profileData = {
      uid,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      role: normalizedRole,
      dealerStatus: normalizedRole === 'Dealer' ? 'Pending' : 'Approved',
      referralCode: generateReferralCode(),
      fcmToken: '',
      createdAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'users', uid), profileData);
    setUserProfile(profileData);
    return { user: credential.user, profile: profileData };
  };

  const login = async (email, password) => {
    if (!isFirebaseConfigured) {
      throw new Error('Firebase is not configured. Please add your keys to .env.');
    }

    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    const snap = await getDoc(doc(db, 'users', credential.user.uid));
    if (!snap.exists()) {
      await signOut(auth);
      throw new Error('User profile not found in database.');
    }
    const profile = snap.data();
    setUserProfile(profile);
    return { user: credential.user, profile };
  };

  const adminLogin = async (email, password) => {
    if (!isFirebaseConfigured) {
      throw new Error('Firebase is not configured. Please add your keys to .env.');
    }

    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    const snap = await getDoc(doc(db, 'users', credential.user.uid));
    if (!snap.exists() || snap.data().role !== 'Admin') {
      await signOut(auth);
      throw new Error('Access Denied: Admin privileges required.');
    }
    const profile = snap.data();
    setUserProfile(profile);
    return { user: credential.user, profile };
  };

  const logout = async () => {
    setUserProfile(null);
    setCurrentUser(null);
    if (isFirebaseConfigured) {
      await signOut(auth);
    }
  };

  const updateLocalUserProfile = (patch) => {
    setUserProfile((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const value = {
    currentUser,
    userProfile,
    userRole: userProfile?.role || null,
    dealerStatus: userProfile?.dealerStatus || null,
    loading,
    signup,
    login,
    adminLogin,
    logout,
    updateLocalUserProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
