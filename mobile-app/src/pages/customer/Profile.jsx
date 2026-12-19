import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, setDoc } from 'firebase/firestore';
import {
  User,
  Copy,
  Check,
  Share2,
  Gift,
  Moon,
  Sun,
  LogOut,
  Phone,
  Mail,
  Shield,
  Bell,
  BellOff,
} from 'lucide-react';
import { db, isFirebaseConfigured } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import {
  checkNotificationPermissionStatus,
  enablePushNotifications,
  getNotificationsEnabled,
  setNotificationsPreference,
} from '../../utils/notifications';
import BottomNav from '../../components/BottomNav';

function deriveReferralCode(uid) {
  const clean = String(uid || 'AQUA').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = (clean.slice(0, 4) || '2026').padEnd(4, 'X');
  return `AQUA-${suffix}`;
}

export default function Profile() {
  const { currentUser, userProfile, userRole, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [copied, setCopied] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(() => getNotificationsEnabled(userProfile));
  const [togglingNotif, setTogglingNotif] = useState(false);
  const [notifNotice, setNotifNotice] = useState('');

  const referralCode =
    userProfile?.referralCode || (currentUser?.uid ? deriveReferralCode(currentUser.uid) : 'AQUA-0000');
  const serviceCredit = Number(userProfile?.serviceCredit ?? 0);
  const referralCount = Number(userProfile?.referralCount ?? 0);

  // Ensure referralCode, serviceCredit, referralCount, hasUsedReferral, and notificationsEnabled exist in Firestore
  useEffect(() => {
    if (!currentUser?.uid || !userProfile || !isFirebaseConfigured) return;

    const missingCode = !userProfile.referralCode;
    const missingCredit = typeof userProfile.serviceCredit !== 'number';
    const missingCount = typeof userProfile.referralCount !== 'number';
    const missingUsedFlag = typeof userProfile.hasUsedReferral !== 'boolean';
    const missingNotifPref = typeof userProfile.notificationsEnabled !== 'boolean';

    if (missingCode || missingCredit || missingCount || missingUsedFlag || missingNotifPref) {
      const updates = {};
      if (missingCode) updates.referralCode = deriveReferralCode(currentUser.uid);
      if (missingCredit) updates.serviceCredit = 0;
      if (missingCount) updates.referralCount = 0;
      if (missingUsedFlag) updates.hasUsedReferral = false;
      if (missingNotifPref) {
        checkNotificationPermissionStatus().then((perm) => {
          setDoc(
            doc(db, 'users', currentUser.uid),
            {
              ...updates,
              notificationsEnabled: perm === 'granted' ? true : getNotificationsEnabled(userProfile),
            },
            { merge: true }
          ).catch((err) => {
            console.warn('Could not initialize user referral fields:', err);
          });
        });
      } else {
        setDoc(doc(db, 'users', currentUser.uid), updates, { merge: true }).catch((err) => {
          console.warn('Could not initialize user referral fields:', err);
        });
      }
    }
  }, [currentUser, userProfile]);

  useEffect(() => {
    setNotifEnabled(getNotificationsEnabled(userProfile));
  }, [userProfile]);

  const emitToast = (title, body) => {
    window.dispatchEvent(new CustomEvent('aquapure:toast', { detail: { title, body } }));
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(referralCode).catch(() => {});
    setCopied(true);
    emitToast('Referral Code Copied', `Share ${referralCode} with friends for ₹500–₹1,000 off.`);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleShare = async () => {
    const shareText = `Use my AquaPure referral code ${referralCode} to get ₹500 off on orders ₹6,000+ or ₹1,000 off on ₹10,000+!`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'AquaPure Refer & Earn',
          text: shareText,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    navigator.clipboard?.writeText(shareText).catch(() => {});
    emitToast('Invite Copied', 'Referral message copied to clipboard for sharing.');
  };

  const handleToggleNotifications = async () => {
    setNotifNotice('');
    setTogglingNotif(true);
    try {
      if (!notifEnabled) {
        const permission = await checkNotificationPermissionStatus();

        if (permission === 'denied') {
          setNotifNotice(
            'Notifications are blocked in your browser/device settings. Enable them there to turn alerts ON.'
          );
          return;
        }

        const result = await enablePushNotifications(currentUser);
        if (result.ok) {
          await setNotificationsPreference(currentUser, true);
          setNotifEnabled(true);
          emitToast('Push Notifications ON', result.message);
        } else {
          await setNotificationsPreference(currentUser, false);
          setNotifEnabled(false);
          if (result.denied) {
            setNotifNotice(
              'Notifications are blocked in your browser/device settings. Enable them there to turn alerts ON.'
            );
          } else {
            setNotifNotice(result.reason || 'Could not enable push notifications.');
          }
        }
      } else {
        await setNotificationsPreference(currentUser, false);
        setNotifEnabled(false);
      }
    } finally {
      setTogglingNotif(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-logo">
            <User size={22} />
            <span>My Profile</span>
          </div>
          <span className="brand-badge">{userRole || 'Customer'}</span>
        </div>
      </header>

      <main className="page-container">
        <div className="stack" style={{ maxWidth: 560, margin: '0 auto' }}>
          <div className="card stack">
            <div className="row-between">
              <div>
                <h1 style={{ margin: 0, fontSize: '1.25rem' }}>{userProfile?.name || 'AquaPure User'}</h1>
                <span className="text-muted">Role: {userRole || 'Customer'}</span>
              </div>
              {userRole === 'Dealer' && (
                <span className={`status-badge status-${(userProfile?.dealerStatus || 'Pending').toLowerCase()}`}>
                  {userProfile?.dealerStatus || 'Pending'}
                </span>
              )}
            </div>

            <div className="stack" style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Mail size={17} color="var(--primary)" />
                <span>{userProfile?.email || currentUser?.email}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Phone size={17} color="var(--primary)" />
                <span>{userProfile?.phone || 'Not provided'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Shield size={17} color="var(--primary)" />
                <span>UID: {currentUser?.uid}</span>
              </div>
            </div>
          </div>

          {/* Refer & Earn Card */}
          <div className="card stack">
            <div className="row-between">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Gift size={20} color="var(--primary)" />
                <strong style={{ fontSize: '1.04rem' }}>Refer &amp; Earn</strong>
              </div>
              <span className="brand-badge">{referralCode}</span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 10,
                background: 'var(--surface-alt)',
                padding: 12,
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
              }}
            >
              <div>
                <div className="text-muted" style={{ fontSize: '0.76rem' }}>Service Credit</div>
                <strong style={{ fontSize: '1.18rem', color: 'var(--success)' }}>
                  ₹{serviceCredit.toLocaleString('en-IN')}
                </strong>
              </div>
              <div>
                <div className="text-muted" style={{ fontSize: '0.76rem' }}>Successful Referrals</div>
                <strong style={{ fontSize: '1.18rem', color: 'var(--primary)' }}>
                  {referralCount}
                </strong>
              </div>
            </div>

            <div className="text-muted" style={{ fontSize: '0.82rem' }}>
              ₹500 off on ₹6,000+ · ₹1,000 off on ₹10,000+
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
                {copied ? <Check size={15} color="var(--success)" /> : <Copy size={15} />}
                {copied ? 'Copied!' : 'Copy Code'}
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleShare}>
                <Share2 size={15} /> Share
              </button>
            </div>
          </div>

          {/* Push Notifications ON/OFF Toggle */}
          <div className="card stack" style={{ gap: 10 }}>
            <div className="row-between">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {notifEnabled ? (
                  <Bell size={19} color="var(--primary)" />
                ) : (
                  <BellOff size={19} color="var(--text-muted)" />
                )}
                <div>
                  <strong>Push Notifications</strong>
                  <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                    Turn off anytime here
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifEnabled}
                aria-label="Toggle Push Notifications"
                disabled={togglingNotif}
                onClick={handleToggleNotifications}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 12px',
                  borderRadius: 999,
                  border: `1px solid ${notifEnabled ? 'var(--primary)' : 'var(--border)'}`,
                  background: notifEnabled ? 'var(--primary)' : 'var(--surface-alt)',
                  color: notifEnabled ? '#ffffff' : 'var(--text-muted)',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: togglingNotif ? 'wait' : 'pointer',
                  transition: 'all 0.18s ease',
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: notifEnabled ? '#ffffff' : 'var(--text-muted)',
                  }}
                />
                {togglingNotif ? '...' : notifEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            {notifNotice && (
              <div className="alert alert-error" style={{ margin: 0, fontSize: '0.82rem' }}>
                {notifNotice}
              </div>
            )}
          </div>

          <div className="card row-between">
            <div>
              <strong>Appearance</strong>
              <div className="text-muted">Switch between Light and Dark theme</div>
            </div>
            <button type="button" className="btn btn-secondary" onClick={toggleTheme}>
              {isDark ? (
                <>
                  <Sun size={16} /> Light Mode
                </>
              ) : (
                <>
                  <Moon size={16} /> Dark Mode
                </>
              )}
            </button>
          </div>

          <button type="button" className="btn btn-outline-danger btn-block" onClick={handleLogout}>
            <LogOut size={18} /> Logout
          </button>
        </div>
      </main>

      <BottomNav mode={userRole === 'Dealer' ? 'dealer' : 'customer'} />
    </div>
  );
}
