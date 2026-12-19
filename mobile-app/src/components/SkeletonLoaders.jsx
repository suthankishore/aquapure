import React from 'react';

export function ProductGridSkeleton({ count = 8 }) {
  return (
    <div className="product-grid" aria-busy="true" aria-label="Loading products">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="skeleton-card">
          <div className="skeleton-block skeleton-thumb" />
          <div className="skeleton-body">
            <div className="skeleton-block skeleton-line" />
            <div className="skeleton-block skeleton-line-short" />
            <div className="skeleton-block skeleton-btn" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function OrderListSkeleton({ count = 3 }) {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading orders">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card stack">
          <div className="row-between">
            <div style={{ width: '48%', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="skeleton-block skeleton-line" />
              <div className="skeleton-block skeleton-line-short" />
            </div>
            <div className="skeleton-block" style={{ width: 84, height: 24, borderRadius: 999 }} />
          </div>
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }} className="stack">
            <div className="skeleton-block skeleton-line" />
            <div className="skeleton-block skeleton-line-short" />
          </div>
          <div className="row-between" style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
            <div className="skeleton-block skeleton-line-short" />
            <div className="skeleton-block" style={{ width: 72, height: 18 }} />
          </div>
        </div>
      ))}
    </div>
  );
}
