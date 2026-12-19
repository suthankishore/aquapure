import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { Clock, XCircle, LogOut, Moon, Sun, Droplets } from 'lucide-react';
import { db, isFirebaseConfigured } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

export default function DealerPending({ onApproved }) {
  const { currentUser, userProfile, dealerStatus, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [liveStatus, setLiveStatus] = useState(dealerStatus || 'Pending');

  useEffect(() => {
    setLiveStatus(dealerStatus || 'Pending');
  }, [dealerStatus]);

  useEffect(() => {
    if (!currentUser || !isFirebaseConfigured) return undefined;

    const unsubscribe = onSnapshot(doc(db, 'users', currentUser.uid), (snap) => {
      if (snap.exists()) {
        const status = snap.data().dealerStatus || 'Pending';
        setLiveStatus(status);
        if (status === 'Approved' && onApproved) {
          onApproved();
        }
      }
    });

    return () => unsubscribe();
  }, [currentUser, onApproved]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const isRejected = liveStatus === 'Rejected';

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <div className="row-between" style={{ marginBottom: 18 }}>
          <div className="brand-logo">
            <Droplets size={22} />
            <span>AquaPure Dealer</span>
          </div>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Toggle theme">
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        {isRejected ? (
          <XCircle size={54} color="var(--danger)" style={{ margin: '8px auto 12px' }} />
        ) : (
          <Clock size={54} color="var(--warning)" style={{ margin: '8px auto 12px' }} />
        )}

        <h1 style={{ fontSize: '1.35rem', margin: '0 0 8px' }}>
          {isRejected ? 'Dealer Application Rejected' : 'Dealer Account Pending Approval'}
        </h1>

        <p className="text-muted" style={{ margin: '0 0 16px' }}>
          {isRejected
            ? 'Your wholesale partner request was declined by the administrator. Please contact AquaPure support for details.'
            : `Hello ${userProfile?.name || 'Partner'}, your wholesale account is currently under review. This screen unlocks automatically as soon as Admin approves your account.`}
        </p>

        <div className="card" style={{ textAlign: 'left', marginBottom: 18, background: 'var(--surface-alt)' }}>
          <div className="row-between" style={{ marginBottom: 6 }}>
            <span className="text-muted">Status</span>
            <span className={`status-badge status-${liveStatus.toLowerCase()}`}>{liveStatus}</span>
          </div>
          <div className="row-between">
            <span className="text-muted">Registered Email</span>
            <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>{userProfile?.email || currentUser?.email}</span>
          </div>
        </div>

        <button type="button" className="btn btn-outline-danger btn-block" onClick={handleLogout}>
          <LogOut size={17} /> Sign Out
        </button>
      </div>
    </div>
  );
}
