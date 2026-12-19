import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'demo-aquapure.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'demo-aquapure',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'demo-aquapure.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:000000000000:web:demo',
};

export const isFirebaseConfigured = Boolean(
  import.meta.env.VITE_FIREBASE_API_KEY &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID &&
  import.meta.env.VITE_FIREBASE_APP_ID
);

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

let messaging = null;
let messagingPromise = null;

export async function getFirebaseMessaging() {
  if (!isFirebaseConfigured) return null;
  if (messaging) return messaging;
  if (!messagingPromise) {
    messagingPromise = isSupported()
      .then((supported) => {
        if (!supported) return null;
        messaging = getMessaging(app);
        return messaging;
      })
      .catch((err) => {
        console.warn('FCM not supported in this environment:', err);
        return null;
      });
  }
  return messagingPromise;
}

// Safely initialize exported messaging instance when supported
getFirebaseMessaging();

export { messaging };

export async function requestFcmToken() {
  try {
    const msg = await getFirebaseMessaging();
    if (!msg) return null;
    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    if (!vapidKey) return null;
    let serviceWorkerRegistration;
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      serviceWorkerRegistration = await navigator.serviceWorker
        .register('/firebase-messaging-sw.js')
        .catch(() => undefined);
    }
    const token = await getToken(msg, { vapidKey, serviceWorkerRegistration });
    return token || null;
  } catch (err) {
    console.warn('Could not retrieve FCM token:', err);
    return null;
  }
}
