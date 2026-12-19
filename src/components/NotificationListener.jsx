import React, { useCallback, useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { BellRing, X } from 'lucide-react';
import { db, isFirebaseConfigured } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { showBrowserNotification, subscribeForegroundMessages } from '../utils/notifications';

export default function NotificationListener() {
  const { currentUser, userRole } = useAuth();
  const [toasts, setToasts] = useState([]);
  const toastCounterRef = useRef(0);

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
      pushToast(title, body);
      showBrowserNotification(title, body);
    },
    [pushToast]
  );

  // Listen to custom in-app toast events (e.g., from PushAlertButton)
  useEffect(() => {
    const handleCustomToast = (e) => {
      const { title, body } = e.detail || {};
      if (title) pushToast(title, body || '');
    };
    window.addEventListener('aquapure:toast', handleCustomToast);
    return () => window.removeEventListener('aquapure:toast', handleCustomToast);
  }, [pushToast]);

  // Listen to foreground FCM messages
  useEffect(() => {
    if (!currentUser || !isFirebaseConfigured) return undefined;
    let unsubscribe = () => {};
    let active = true;

    subscribeForegroundMessages(({ title, body }) => {
      if (active) pushToast(title, body);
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
  }, [currentUser, pushToast]);

  // Real-time Firestore order alerts for Admin & Customer/Dealer
  useEffect(() => {
    if (!currentUser || !userRole || !isFirebaseConfigured) return undefined;

    if (userRole === 'Admin') {
      let initialized = false;
      const unsubscribe = onSnapshot(collection(db, 'orders'), (snapshot) => {
        if (!initialized) {
          initialized = true;
          return;
        }
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const order = change.doc.data();
            const amount = Number(order.total ?? order.totalAmount ?? 0).toLocaleString('en-IN');
            const buyer = order.userName || order.userEmail || 'Customer';
            triggerAlert(
              'New Order Received',
              `${order.orderId || change.doc.id} from ${buyer} — ₹${amount}`
            );
          }
        });
      });
      return () => unsubscribe();
    }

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
              triggerAlert(
                `Order ${data.orderId || change.doc.id} Updated`,
                `Status changed from ${prevStatus} to ${nextStatus}`
              );
            }
          }
        });
      });

      return () => unsubscribe();
    }

    return undefined;
  }, [currentUser, userRole, triggerAlert]);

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
