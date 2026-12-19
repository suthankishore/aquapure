import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { LocalNotifications } from '@capacitor/local-notifications';
import { doc, setDoc } from 'firebase/firestore';
import { getToken, onMessage } from 'firebase/messaging';
import { db, getFirebaseMessaging, isFirebaseConfigured } from '../firebase';

const NOTIF_PREF_KEY = 'aquapure_notifications_enabled';

export async function checkNotificationPermissionStatus() {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await PushNotifications.checkPermissions();
      if (status.receive === 'granted') return 'granted';
      if (status.receive === 'denied') return 'denied';
      return 'default';
    } catch (err) {
      console.warn('Native checkPermissions failed:', err);
      return 'default';
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    return Notification.permission;
  }
  return 'denied';
}

export function getNotificationsEnabled(userProfile) {
  try {
    const localVal = localStorage.getItem(NOTIF_PREF_KEY);
    if (localVal === 'false') return false;
    if (localVal === 'true') return true;
  } catch {
    // ignore storage errors
  }
  if (typeof userProfile?.notificationsEnabled === 'boolean') {
    return userProfile.notificationsEnabled;
  }
  if (!Capacitor.isNativePlatform() && typeof window !== 'undefined' && 'Notification' in window) {
    return Notification.permission !== 'denied';
  }
  return true;
}

export async function setNotificationsPreference(user, enabled) {
  const nextVal = Boolean(enabled);
  try {
    localStorage.setItem(NOTIF_PREF_KEY, String(nextVal));
  } catch {
    // ignore storage errors
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('aquapure:notif-pref', { detail: { enabled: nextVal } })
    );
  }

  if (isFirebaseConfigured && user?.uid) {
    try {
      await setDoc(
        doc(db, 'users', user.uid),
        { notificationsEnabled: nextVal },
        { merge: true }
      );
    } catch (err) {
      console.warn('Could not sync notificationsEnabled to Firestore:', err);
    }
  }
}

export async function showBrowserNotification(title, body, data = {}) {
  try {
    if (Capacitor.isNativePlatform()) {
      const uniqueId = Math.floor(Math.random() * 100000) + 1;
      await LocalNotifications.schedule({
        notifications: [
          {
            id: uniqueId,
            title: title || 'AquaPure Update',
            body: body || '',
            channelId: 'aquapure_alerts',
            sound: 'default',
            schedule: { at: new Date(Date.now() + 100) },
            extra: data,
          },
        ],
      });
      return;
    }

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  } catch (err) {
    console.warn('Notification popup skipped:', err);
  }
}

export async function enablePushNotifications(user) {
  if (Capacitor.isNativePlatform()) {
    try {
      let pushPerm = await PushNotifications.checkPermissions();
      if (pushPerm.receive === 'prompt' || pushPerm.receive === 'prompt-with-rationale') {
        pushPerm = await PushNotifications.requestPermissions();
      }

      if (pushPerm.receive !== 'granted') {
        return {
          ok: false,
          denied: pushPerm.receive === 'denied',
          reason:
            'Notifications are blocked in your browser/device settings. Enable them there to turn alerts ON.',
        };
      }

      await PushNotifications.register();

      try {
        let localPerm = await LocalNotifications.checkPermissions();
        if (localPerm.display === 'prompt' || localPerm.display === 'prompt-with-rationale') {
          await LocalNotifications.requestPermissions();
        }
      } catch (localErr) {
        console.warn('LocalNotifications permission check skipped:', localErr);
      }

      if (isFirebaseConfigured && user?.uid) {
        await setDoc(
          doc(db, 'users', user.uid),
          { notificationsEnabled: true },
          { merge: true }
        ).catch(() => {});
      }

      return {
        ok: true,
        token: null,
        message: 'Push alerts enabled on Android device.',
      };
    } catch (err) {
      console.warn('Native push enable error:', err);
      return {
        ok: false,
        denied: false,
        reason: err?.message || 'Could not enable push notifications on this device.',
      };
    }
  }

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
      denied: permission === 'denied',
      reason: 'Notifications are blocked in your browser/device settings. Enable them there to turn alerts ON.',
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
        message: 'Browser notifications enabled.',
      };
    }

    const token = await getToken(messagingInstance, {
      vapidKey,
      serviceWorkerRegistration,
    });

    if (token && user?.uid) {
      await setDoc(
        doc(db, 'users', user.uid),
        { fcmToken: token, notificationsEnabled: true },
        { merge: true }
      );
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
      onAlert({ title, body, data: payload?.data || {} });
    }
  });
}
