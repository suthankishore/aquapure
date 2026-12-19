import React, { useEffect, useState } from 'react';
import { CreditCard, Smartphone, ShieldCheck, X, Droplets, Lock } from 'lucide-react';

function generateSimulatedPaymentId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';
  for (let i = 0; i < 14; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `pay_test_${suffix}`;
}

export default function RazorpayTestModal({
  isOpen,
  amount,
  customerName = '',
  customerEmail = '',
  onPaymentSuccess,
  onCancel,
}) {
  const [method, setMethod] = useState('card');
  const [cardNumber, setCardNumber] = useState('4111 1111 1111 4242');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvv, setCardCvv] = useState('123');
  const [upiId, setUpiId] = useState('success@razorpay');
  const [processing, setProcessing] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setProcessing(false);
      setLocalError('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !processing) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, processing, onCancel]);

  if (!isOpen) return null;

  const formattedAmount = Number(amount || 0).toLocaleString('en-IN');

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    setLocalError('');

    if (method === 'card') {
      const digits = cardNumber.replace(/\s+/g, '');
      if (digits.length < 12 || !cardExpiry.trim() || cardCvv.trim().length < 3) {
        setLocalError('Please enter valid test card details.');
        return;
      }
    } else if (!upiId.trim() || !upiId.includes('@')) {
      setLocalError('Please enter a valid test UPI ID (e.g. success@razorpay).');
      return;
    }

    setProcessing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const paymentId = generateSimulatedPaymentId();
      await onPaymentSuccess(paymentId);
    } catch (err) {
      setLocalError(err?.message || 'Payment could not be finalized.');
      setProcessing(false);
    }
  };

  return (
    <div
      className="lightbox-backdrop"
      onClick={() => {
        if (!processing) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Razorpay Test Mode Checkout"
    >
      <div
        className="lightbox-content"
        style={{ maxWidth: 420, borderRadius: 16 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Razorpay-style Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, #072654 0%, #0284c7 100%)',
            color: '#ffffff',
            padding: '16px 18px',
          }}
        >
          <div className="row-between" style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: 'rgba(255, 255, 255, 0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Droplets size={20} color="#ffffff" />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: '1.05rem' }}>AquaPure</strong>
                  <span
                    style={{
                      fontSize: '0.66rem',
                      fontWeight: 800,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: '#f59e0b',
                      color: '#111827',
                      letterSpacing: '0.04em',
                    }}
                  >
                    TEST MODE
                  </span>
                </div>
                <div style={{ fontSize: '0.76rem', opacity: 0.85 }}>
                  {customerName || customerEmail || 'Trusted Razorpay Test Checkout'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onCancel}
              disabled={processing}
              aria-label="Cancel payment"
              style={{
                background: 'rgba(255, 255, 255, 0.14)',
                border: 'none',
                color: '#ffffff',
                width: 32,
                height: 32,
                borderRadius: 8,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: processing ? 'not-allowed' : 'pointer',
              }}
            >
              <X size={17} />
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              paddingTop: 10,
              borderTop: '1px solid rgba(255, 255, 255, 0.18)',
            }}
          >
            <span style={{ fontSize: '0.8rem', opacity: 0.88 }}>Amount Payable</span>
            <strong style={{ fontSize: '1.35rem', letterSpacing: '-0.02em' }}>
              ₹{formattedAmount}
            </strong>
          </div>
        </div>

        {/* Body */}
        <form onSubmit={handlePaySubmit} style={{ padding: 18 }}>
          {processing ? (
            <div style={{ textAlign: 'center', padding: '28px 12px' }}>
              <div className="spinner" style={{ margin: '0 auto 14px' }} />
              <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 4 }}>
                Processing Payment...
              </div>
              <div className="text-muted" style={{ fontSize: '0.82rem' }}>
                Confirming Razorpay Test Mode transaction for ₹{formattedAmount}
              </div>
            </div>
          ) : (
            <>
              <div className="role-toggle" role="tablist" aria-label="Payment method">
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'card'}
                  className={`role-option ${method === 'card' ? 'active' : ''}`}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  onClick={() => {
                    setMethod('card');
                    setLocalError('');
                  }}
                >
                  <CreditCard size={16} /> Card
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'upi'}
                  className={`role-option ${method === 'upi' ? 'active' : ''}`}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  onClick={() => {
                    setMethod('upi');
                    setLocalError('');
                  }}
                >
                  <Smartphone size={16} /> UPI
                </button>
              </div>

              {localError && <div className="alert alert-error">{localError}</div>}

              {method === 'card' ? (
                <div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="rzp-card-num">
                      Test Card Number
                    </label>
                    <input
                      id="rzp-card-num"
                      type="text"
                      className="input"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      placeholder="4111 1111 1111 4242"
                      required
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div className="form-group">
                      <label className="form-label" htmlFor="rzp-card-exp">
                        Expiry (MM/YY)
                      </label>
                      <input
                        id="rzp-card-exp"
                        type="text"
                        className="input"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        placeholder="12/28"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="rzp-card-cvv">
                        CVV
                      </label>
                      <input
                        id="rzp-card-cvv"
                        type="password"
                        className="input"
                        maxLength={4}
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                        placeholder="123"
                        required
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="form-group">
                  <label className="form-label" htmlFor="rzp-upi-id">
                    Test UPI ID / VPA
                  </label>
                  <input
                    id="rzp-upi-id"
                    type="text"
                    className="input"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="success@razorpay"
                    required
                  />
                  <div className="text-muted" style={{ fontSize: '0.76rem', marginTop: 6 }}>
                    Tip: Keep <code>success@razorpay</code> for instant simulated payment approval.
                  </div>
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 4 }}>
                <Lock size={16} /> Pay ₹{formattedAmount}
              </button>

              <div
                className="text-muted"
                style={{
                  marginTop: 12,
                  fontSize: '0.74rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                }}
              >
                <ShieldCheck size={14} color="var(--success)" />
                <span>Simulated Razorpay Test Mode — No real money charged</span>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
