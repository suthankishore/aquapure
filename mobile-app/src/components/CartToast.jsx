import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';

export default function CartToast() {
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState('Added to Cart');
  const timerRef = useRef(null);

  useEffect(() => {
    const handleCartAdded = (e) => {
      const productName = e.detail?.name;
      setMessage(productName ? `Added to Cart — ${productName}` : 'Added to Cart');
      setVisible(true);

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setVisible(false);
      }, 2000);
    };

    window.addEventListener('aquapure:cart-added', handleCartAdded);
    return () => {
      window.removeEventListener('aquapure:cart-added', handleCartAdded);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: 78,
        left: 0,
        right: 0,
        zIndex: 90,
        display: 'flex',
        justifyContent: 'center',
        padding: '0 16px',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          background: 'var(--text)',
          color: 'var(--bg)',
          padding: '10px 16px',
          borderRadius: 999,
          boxShadow: 'var(--shadow-md)',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          fontSize: '0.86rem',
          fontWeight: 600,
          maxWidth: '100%',
          animation: 'fadeSlideIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <CheckCircle2 size={16} color="var(--success)" style={{ flexShrink: 0 }} />
        <span
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: 280,
          }}
        >
          {message}
        </span>
      </div>
    </div>
  );
}
