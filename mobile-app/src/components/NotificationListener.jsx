import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { LocalNotifications } from '@capacitor/local-notifications';
import { BellRing, X } from 'lucide-react';
import { db, isFirebaseConfigured } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  getNotificationsEnabled,
  showBrowserNotification,
  subscribeForegroundMessages,
} from '../utils/notifications';

export default function NotificationListener() {
  const { currentUser, userProfile, userRole } = useAuth();
  const navigate = useNavigate();
  const [toasts, setToasts] = useState([]);
  const toastCounterRef = useRef(0);
  const recentOrderNotifRef = useRef(new Map());
  const notificationsEnabledRef = useRef(getNotificationsEnabled(userProfile));

  const shouldEmitOrderAlert = useCallback((orderId, status) => {
    if (!orderId || !status) return true;
    const now = Date.now();
    for (const [k, ts] of recentOrderNotifRef.current.entries()) {
      if (now - ts > 15000) {
        recentOrderNotifRef.current.delete(k);
      }
    }
    const key = `${String(orderId)}:${String(status)}`;
    const prevTs = recentOrderNotifRef.current.get(key);
    if (prevTs && now - prevTs < 15000) {
      return false;
    }
    recentOrderNotifRef.current.set(key, now);
    return true;
  }, []);

  useEffect(() => {
    notificationsEnabledRef.current = getNotificationsEnabled(userProfile);
  }, [userProfile]);

  useEffect(() => {
    const handlePrefChange = (e) => {
      if (typeof e.detail?.enabled === 'boolean') {
        notificationsEnabledRef.current = e.detail.enabled;
      }
    };
    window.addEventListener('aquapure:notif-pref', handlePrefChange);
    return () => window.removeEventListener('aquapure:notif-pref', handlePrefChange);
  }, []);

  const pushToast = useCallback((title, body) => {
    toastCounterRef.current += 1;
    const id = `${Date.now()}-${toastCounterRef.current}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, body }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
  }, []);

  const triggerAlert = useCallback(
    (title, body) => {
      if (!notificationsEnabledRef.current) return;
      pushToast(title, body);
      showBrowserNotification(title, body);
    },
    [pushToast]
  );

  // Listen to explicit UI feedback toasts (e.g., Copy Referral Code, Toggle feedback)
  useEffect(() => {
    const handleCustomToast = (e) => {
      const { title, body } = e.detail || {};
      if (title) pushToast(title, body || '');
    };
    window.addEventListener('aquapure:toast', handleCustomToast);
    return () => window.removeEventListener('aquapure:toast', handleCustomToast);
  }, [pushToast]);

  // Create high-importance Android notification channel on native startup
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const initChannels = async () => {
      try {
        if (Capacitor.getPlatform() === 'android') {
          await LocalNotifications.createChannel({
            id: 'aquapure_alerts',
            name: 'AquaPure Alerts',
            importance: 5,
            sound: 'default',
            vibration: true,
          });
        }
      } catch (err) {
        console.warn('LocalNotifications channel setup skipped:', err);
      }
    };

    initChannels();
  }, []);

  // Native Android/iOS Capacitor Push Notifications registration & foreground/tap handling
  useEffect(() => {
    if (!currentUser || !Capacitor.isNativePlatform()) return undefined;

    let active = true;
    const listenerHandles = [];

    const setupNativePush = async () => {
      try {
        const regHandle = await PushNotifications.addListener('registration', async (token) => {
          if (!active || !token?.value || !isFirebaseConfigured || !currentUser?.uid) return;
          try {
            await setDoc(
              doc(db, 'users', currentUser.uid),
              { fcmToken: token.value },
              { merge: true }
            );
          } catch (err) {
            console.warn('Failed to save native FCM token:', err);
          }
        });
        listenerHandles.push(regHandle);

        const errHandle = await PushNotifications.addListener('registrationError', (err) => {
          console.warn('Native push registration error:', err);
        });
        listenerHandles.push(errHandle);

        const recvHandle = await PushNotifications.addListener(
          'pushNotificationReceived',
          async (notification) => {
            if (!active || !notificationsEnabledRef.current) return;
            const orderId = notification?.data?.orderId;
            const status = notification?.data?.status;
            if (!shouldEmitOrderAlert(orderId, status)) return;

            const title =
              notification?.title || notification?.data?.title || 'AquaPure Update';
            const body =
              notification?.body || notification?.data?.body || '';
            pushToast(title, body);

            try {
              const uniqueId = Math.floor(Math.random() * 100000) + 1;
              await LocalNotifications.schedule({
                notifications: [
                  {
                    id: uniqueId,
                    title,
                    body,
                    channelId: 'aquapure_alerts',
                    sound: 'default',
                    schedule: { at: new Date(Date.now() + 100) },
                    extra: notification?.data || {},
                  },
                ],
              });
            } catch (schedErr) {
              console.warn('Foreground local notification schedule failed:', schedErr);
            }
          }
        );
        listenerHandles.push(recvHandle);

        const actionHandle = await PushNotifications.addListener(
          'pushNotificationActionPerformed',
          (action) => {
            if (!active) return;
            const targetRoute = action?.notification?.data?.route || '/orders';
            navigate(targetRoute);
          }
        );
        listenerHandles.push(actionHandle);

        const localActionHandle = await LocalNotifications.addListener(
          'localNotificationActionPerformed',
          (action) => {
            if (!active) return;
            const targetRoute = action?.notification?.extra?.route || '/orders';
            navigate(targetRoute);
          }
        );
        listenerHandles.push(localActionHandle);

        let permStatus = await PushNotifications.checkPermissions();
        if (permStatus.receive === 'prompt' || permStatus.receive === 'prompt-with-rationale') {
          permStatus = await PushNotifications.requestPermissions();
        }
        if (permStatus.receive === 'granted') {
          await PushNotifications.register();
          let localPerm = await LocalNotifications.checkPermissions();
          if (localPerm.display === 'prompt' || localPerm.display === 'prompt-with-rationale') {
            await LocalNotifications.requestPermissions();
          }
        }
      } catch (err) {
        console.warn('Native push setup failed safely:', err);
      }
    };

    setupNativePush();

    return () => {
      active = false;
      listenerHandles.forEach((handle) => {
        if (handle && typeof handle.remove === 'function') {
          handle.remove().catch(() => {});
        }
      });
    };
  }, [currentUser, navigate, pushToast, shouldEmitOrderAlert]);

  // Listen to foreground web FCM messages (muted when user toggles Push Notifications OFF)
  useEffect(() => {
    if (!currentUser || !isFirebaseConfigured || Capacitor.isNativePlatform()) return undefined;
    let unsubscribe = () => {};
    let active = true;

    subscribeForegroundMessages(({ title, body, data }) => {
      if (!active || !notificationsEnabledRef.current) return;
      if (!shouldEmitOrderAlert(data?.orderId, data?.status)) return;
      triggerAlert(title, body);
    }).then((unsub) => {
      if (active && typeof unsub === 'function') {
        unsubscribe = unsub;
      } else if (typeof unsub === 'function') {
        unsub();
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [currentUser, triggerAlert, shouldEmitOrderAlert]);

  // Real-time Firestore order status alerts for Customer/Dealer
  useEffect(() => {
    if (!currentUser || !userRole || !isFirebaseConfigured) return undefined;

    if (userRole === 'Customer' || userRole === 'Dealer') {
      let initialized = false;
      const statusMap = new Map();
      const ordersQuery = query(collection(db, 'orders'), where('userId', '==', currentUser.uid));

      const unsubscribe = onSnapshot(ordersQuery, (snapshot) => {
        if (!initialized) {
          snapshot.docs.forEach((d) => {
            statusMap.set(d.id, d.data().status);
          });
          initialized = true;
          return;
        }

        snapshot.docChanges().forEach((change) => {
          const data = change.doc.data();
          const prevStatus = statusMap.get(change.doc.id);
          const nextStatus = data.status;

          if (change.type === 'added') {
            statusMap.set(change.doc.id, nextStatus);
          } else if (change.type === 'modified') {
            statusMap.set(change.doc.id, nextStatus);
            if (prevStatus && nextStatus && prevStatus !== nextStatus) {
              const orderKey = data.orderId || change.doc.id;
              if (shouldEmitOrderAlert(orderKey, nextStatus)) {
                triggerAlert(
                  `Order ${orderKey} Updated`,
                  `Status changed from ${prevStatus} to ${nextStatus}`
                );
              }
            }
          }
        });
      });

      return () => unsubscribe();
    }

    return undefined;
  }, [currentUser, userRole, triggerAlert, shouldEmitOrderAlert]);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      style={{
        position: 'fixed',
        top: 72,
        right: 16,
        zIndex: 95,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        width: 'min(350px, calc(100vw - 32px))',
      }}
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          style={{
            background: 'var(--surface)',
            color: 'var(--text)',
            border: '1px solid var(--primary)',
            borderLeft: '4px solid var(--primary)',
            borderRadius: 12,
            padding: '12px 14px',
            boxShadow: 'var(--shadow-md)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 10,
          }}
        >
          <BellRing size={18} color="var(--primary)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{toast.title}</div>
            {toast.body && (
              <div className="text-muted" style={{ fontSize: '0.8rem', marginTop: 2 }}>
                {toast.body}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
            aria-label="Dismiss notification"
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              padding: 2,
              color: 'var(--text-muted)',
            }}
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
