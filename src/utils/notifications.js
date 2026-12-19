import { doc, setDoc } from 'firebase/firestore';
import { getToken, onMessage } from 'firebase/messaging';
import { db, getFirebaseMessaging, isFirebaseConfigured } from '../firebase';

export function showBrowserNotification(title, body) {
  try {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  } catch (err) {
    console.warn('Browser notification skipped:', err);
  }
}

export async function enablePushNotifications(user) {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, reason: 'Browser notifications are not supported here.' };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return {
      ok: false,
      reason: 'Notification permission was denied. Please allow notifications in browser settings.',
    };
  }

  if (!isFirebaseConfigured) {
    return { ok: true, token: null, message: 'Browser notifications enabled.' };
  }

  try {
    let serviceWorkerRegistration;
    if ('serviceWorker' in navigator) {
      serviceWorkerRegistration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    }

    const messagingInstance = await getFirebaseMessaging();
    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;

    if (!messagingInstance || !vapidKey) {
      return {
        ok: true,
        token: null,
        message: 'Browser notifications enabled (FCM VAPID key/messaging unavailable).',
      };
    }

    const token = await getToken(messagingInstance, {
      vapidKey,
      serviceWorkerRegistration,
    });

    if (token && user?.uid) {
      await setDoc(doc(db, 'users', user.uid), { fcmToken: token }, { merge: true });
    }

    return {
      ok: true,
      token: token || null,
      message: token ? 'Push alerts enabled & FCM token saved.' : 'Browser push alerts enabled.',
    };
  } catch (err) {
    console.warn('FCM token setup issue:', err);
    return {
      ok: true,
      token: null,
      message: 'Browser alerts enabled (live in-app & desktop notifications active).',
    };
  }
}

export async function subscribeForegroundMessages(onAlert) {
  const messagingInstance = await getFirebaseMessaging();
  if (!messagingInstance) return () => {};

  return onMessage(messagingInstance, (payload) => {
    const title = payload?.notification?.title || 'AquaPure Notification';
    const body = payload?.notification?.body || 'You have a new update.';

    if (onAlert) {
      onAlert({ title, body });
    }
    showBrowserNotification(title, body);
  });
}
