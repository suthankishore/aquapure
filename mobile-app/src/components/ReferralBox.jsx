import React, { useEffect, useState } from 'react';
import { collection, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { Tag, Wallet, X } from 'lucide-react';
import { db, isFirebaseConfigured } from '../firebase';

export function calculateReferralDiscount(subtotal, appliedReferral) {
  if (!appliedReferral) return 0;
  const amount = Number(subtotal || 0);
  if (amount >= 10000) return 1000;
  if (amount >= 6000) return 500;
  return 0;
}

export default function ReferralBox({
  subtotal,
  currentUser,
  userProfile,
  appliedReferral,
  onApplyReferral,
  onRemoveReferral,
  useServiceCredit,
  onToggleServiceCredit,
}) {
  const [codeInput, setCodeInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [checkingOrderHistory, setCheckingOrderHistory] = useState(true);
  const [hasPriorReferralOrder, setHasPriorReferralOrder] = useState(false);

  // Verify order history as well so prior referral users are blocked even if flag wasn't set yet
  useEffect(() => {
    let active = true;
    if (!currentUser?.uid || !isFirebaseConfigured) {
      setCheckingOrderHistory(false);
      return undefined;
    }

    if (userProfile?.hasUsedReferral === true) {
      setHasPriorReferralOrder(true);
      setCheckingOrderHistory(false);
      return undefined;
    }

    setCheckingOrderHistory(true);
    getDocs(query(collection(db, 'orders'), where('userId', '==', currentUser.uid)))
      .then((snap) => {
        if (!active) return;
        const usedBefore = snap.docs.some((d) => Boolean(d.data()?.referralCodeUsed));
        setHasPriorReferralOrder(usedBefore);
        if (usedBefore) {
          setDoc(
            doc(db, 'users', currentUser.uid),
            { hasUsedReferral: true },
            { merge: true }
          ).catch(() => {});
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingOrderHistory(false);
      });

    return () => {
      active = false;
    };
  }, [currentUser?.uid, userProfile?.hasUsedReferral]);

  const userLoaded = Boolean(userProfile);
  const hasUsedReferral =
    userProfile?.hasUsedReferral === true || hasPriorReferralOrder;
  const canShowReferralInput =
    userLoaded && !checkingOrderHistory && !hasUsedReferral;

  const availableCredit = Math.max(0, Number(userProfile?.serviceCredit || 0));
  const discount = hasUsedReferral ? 0 : calculateReferralDiscount(subtotal, appliedReferral);

  if (!canShowReferralInput && availableCredit <= 0) {
    return null;
  }

  const handleApply = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    if (userProfile?.hasUsedReferral === true || hasPriorReferralOrder) {
      setError('Referral code can only be used on your first order.');
      return;
    }

    const normalized = codeInput.trim().toUpperCase();
    if (!normalized) {
      setError('Please enter a referral code.');
      return;
    }

    const ownCode = (userProfile?.referralCode || '').trim().toUpperCase();
    if (ownCode && normalized === ownCode) {
      setError('You cannot use your own referral code.');
      return;
    }

    if (!isFirebaseConfigured) {
      setError('Firebase is not configured.');
      return;
    }

    setChecking(true);
    try {
      const q = query(collection(db, 'users'), where('referralCode', '==', normalized));
      const snap = await getDocs(q);

      if (snap.empty) {
        setError('Invalid referral code.');
        return;
      }

      const referrerDoc = snap.docs[0];
      const referrerData = referrerDoc.data();
      const referrerUid = referrerData.uid || referrerDoc.id;

      if (referrerUid === currentUser?.uid) {
        setError('You cannot use your own referral code.');
        return;
      }

      onApplyReferral({
        code: normalized,
        referrerUid,
      });

      if (Number(subtotal) < 6000) {
        setInfoMsg('Referral discount applies on orders of ₹6,000+ (₹500 off) or ₹10,000+ (₹1,000 off).');
      }
    } catch (err) {
      setError(err?.message || 'Could not validate referral code.');
    } finally {
      setChecking(false);
    }
  };

  const handleRemove = () => {
    setError('');
    setInfoMsg('');
    setCodeInput('');
    onRemoveReferral();
  };

  return (
    <div
      style={{
        borderTop: '1px solid var(--border)',
        paddingTop: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      {canShowReferralInput && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label
            htmlFor="referral-code-input"
            className="form-label"
            style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Tag size={14} color="var(--primary)" /> Have a Referral Code?
          </label>

          {!appliedReferral ? (
            <form onSubmit={handleApply} style={{ display: 'flex', gap: 8 }}>
              <input
                id="referral-code-input"
                type="text"
                className="input"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="e.g. AQUA-XXXX"
                style={{ flex: 1, padding: '8px 11px', textTransform: 'uppercase' }}
              />
              <button
                type="submit"
                className="btn btn-secondary btn-sm"
                disabled={checking}
                style={{ flexShrink: 0 }}
              >
                {checking ? 'Checking...' : 'Apply'}
              </button>
            </form>
          ) : discount > 0 ? (
            <div
              className="alert alert-success"
              style={{
                margin: 0,
                padding: '8px 12px',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span>
                <strong>₹{discount.toLocaleString('en-IN')} referral discount applied!</strong> ({appliedReferral.code})
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleRemove}
                style={{
                  padding: '3px 8px',
                  background: 'transparent',
                  color: 'var(--success)',
                  border: '1px solid currentColor',
                }}
              >
                <X size={13} /> Remove
              </button>
            </div>
          ) : (
            <div
              className="alert alert-info"
              style={{
                margin: 0,
                padding: '8px 12px',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: '0.82rem' }}>
                Code <strong>{appliedReferral.code}</strong> saved — add ₹{(6000 - Number(subtotal)).toLocaleString('en-IN')} more for ₹500 off (or ₹10,000+ for ₹1,000 off).
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleRemove}
                style={{ padding: '3px 8px', background: 'transparent' }}
              >
                Remove
              </button>
            </div>
          )}

          {error && (
            <div className="alert alert-error" style={{ margin: 0, padding: '8px 12px', fontSize: '0.82rem' }}>
              {error}
            </div>
          )}

          {!appliedReferral && infoMsg && (
            <div className="alert alert-info" style={{ margin: 0, padding: '8px 12px', fontSize: '0.82rem' }}>
              {infoMsg}
            </div>
          )}

          {appliedReferral && discount === 0 && subtotal < 6000 && (
            <div className="text-muted" style={{ fontSize: '0.78rem' }}>
              Referral discount applies on orders of ₹6,000+ (₹500 off) or ₹10,000+ (₹1,000 off).
            </div>
          )}
        </div>
      )}

      {availableCredit > 0 && (
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 12px',
            borderRadius: 'var(--radius-sm)',
            background: useServiceCredit ? 'var(--success-soft)' : 'var(--surface-alt)',
            border: `1px solid ${useServiceCredit ? 'var(--success)' : 'var(--border)'}`,
            cursor: 'pointer',
            fontSize: '0.86rem',
            fontWeight: 600,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Wallet size={16} color={useServiceCredit ? 'var(--success)' : 'var(--primary)'} />
            <span>Use Service Credit (Available: ₹{availableCredit.toLocaleString('en-IN')})</span>
          </span>
          <input
            type="checkbox"
            checked={Boolean(useServiceCredit)}
            onChange={(e) => onToggleServiceCredit(e.target.checked)}
            style={{ width: 17, height: 17, accentColor: 'var(--success)', cursor: 'pointer' }}
          />
        </label>
      )}
    </div>
  );
}
