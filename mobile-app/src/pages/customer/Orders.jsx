import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { Package, MapPin } from 'lucide-react';
import { db, isFirebaseConfigured } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import BottomNav from '../../components/BottomNav';
import { OrderListSkeleton } from '../../components/SkeletonLoaders';

export default function Orders() {
  const { currentUser } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser || !isFirebaseConfigured) {
      setLoading(false);
      return undefined;
    }

    const q = query(collection(db, 'orders'), where('userId', '==', currentUser.uid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ docId: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        setOrders(list);
        setLoading(false);
      },
      (err) => {
        console.error('Orders listener failed:', err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [currentUser]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-logo">
            <Package size={22} />
            <span>My Orders</span>
          </div>
          <span className="brand-badge">Live Updates</span>
        </div>
      </header>

      <main className="page-container">
        {loading ? (
          <OrderListSkeleton count={3} />
        ) : orders.length === 0 ? (
          <div className="empty-state">
            <Package size={36} style={{ margin: '0 auto 10px', opacity: 0.6 }} />
            <p style={{ margin: 0, fontWeight: 600 }}>No orders placed yet.</p>
            <p className="text-muted" style={{ margin: '6px 0 0' }}>
              Your real-time order tracking will appear here.
            </p>
          </div>
        ) : (
          <div className="stack">
            {orders.map((order) => (
              <div key={order.docId} className="card stack">
                <div className="row-between">
                  <div>
                    <strong>{order.orderId}</strong>
                    <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                      Payment ID: {order.paymentId || 'Test Mode'}
                    </div>
                  </div>
                  <span className={`status-badge status-${(order.status || 'Placed').toLowerCase()}`}>
                    {order.status || 'Placed'}
                  </span>
                </div>

                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }} className="stack">
                  {(order.items || []).map((item, idx) => (
                    <div key={`${order.docId}-${idx}`} className="row-between" style={{ fontSize: '0.9rem' }}>
                      <span>
                        {item.name} × <strong>{item.qty}</strong>
                      </span>
                      <span>₹{(Number(item.price) * Number(item.qty)).toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                </div>

                <div className="row-between" style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                  <span className="text-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <MapPin size={14} /> {order.address}
                  </span>
                  <strong style={{ color: 'var(--primary)' }}>
                    ₹{Number(order.totalAmount).toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <BottomNav mode="customer" />
    </div>
  );
}
