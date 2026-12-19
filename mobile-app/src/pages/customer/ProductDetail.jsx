import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ZoomIn, Plus, Minus, ShoppingCart, Check, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { fetchProductById, getFallbackImage } from '../../data/products';
import LightboxModal from '../../components/LightboxModal';
import BottomNav from '../../components/BottomNav';

export default function ProductDetail() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { userRole } = useAuth();
  const { addToCart } = useCart();

  const isWholesale = Boolean(location.state?.isWholesale || userRole === 'Dealer');
  const [product, setProduct] = useState(location.state?.product || null);
  const [loading, setLoading] = useState(!location.state?.product);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    let active = true;
    if (!product || product.id !== id) {
      setLoading(true);
      fetchProductById(id).then((found) => {
        if (active) {
          setProduct(found);
          setLoading(false);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [id, product]);

  useEffect(() => {
    if (product) {
      const minQty = isWholesale ? Math.max(1, Number(product.moq) || 1) : 1;
      setQty(minQty);
    }
  }, [product, isWholesale]);

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading product specifications...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="page-container">
        <button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} /> Back
        </button>
        <div className="empty-state" style={{ marginTop: 16 }}>
          Product not found.
        </div>
      </div>
    );
  }

  const minQty = isWholesale ? Math.max(1, Number(product.moq) || 1) : 1;
  const stepQty = isWholesale ? minQty : 1;
  const displayPrice = isWholesale ? product.wholesalePrice : product.retailPrice;

  const handleAdd = () => {
    addToCart(product, qty, isWholesale);
    window.dispatchEvent(
      new CustomEvent('aquapure:cart-added', {
        detail: { name: product.name, qty },
      })
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate(-1)}>
            <ArrowLeft size={16} /> Back
          </button>
          <span className="brand-badge">{product.category}</span>
        </div>
      </header>

      <main className="page-container">
        <div className="detail-layout">
          <div
            className="detail-image-card"
            onClick={() => setZoomOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setZoomOpen(true);
              }
            }}
            role="button"
            tabIndex={0}
            aria-label="Open product image zoom"
          >
            <img
              src={product.imageUrl}
              alt={product.name}
              className="detail-image"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = getFallbackImage(product.category);
              }}
            />
            <span className="zoom-hint">
              <ZoomIn size={14} /> Tap to Zoom
            </span>
          </div>

          <div className="card stack">
            <div className="row-between">
              <span className={`status-badge ${product.stock > 0 ? 'status-approved' : 'status-rejected'}`}>
                {product.stock > 0 ? `In Stock (${product.stock} units)` : 'Out of Stock'}
              </span>
              {isWholesale && <span className="status-badge status-pending">MOQ: {minQty} Units</span>}
            </div>

            <h1 style={{ fontSize: '1.35rem', margin: 0 }}>{product.name}</h1>

            <div className="price-row">
              <span className="price-main" style={{ fontSize: '1.5rem' }}>
                ₹{Number(displayPrice).toLocaleString('en-IN')}
              </span>
              {isWholesale && (
                <span className="price-strike">MRP ₹{Number(product.retailPrice).toLocaleString('en-IN')}</span>
              )}
            </div>

            <p style={{ margin: 0, color: 'var(--text-muted)' }}>{product.description}</p>

            {Array.isArray(product.specs) && product.specs.length > 0 && (
              <div>
                <h3 style={{ fontSize: '0.94rem', margin: '4px 0 8px' }}>Key Specifications</h3>
                <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  {product.specs.map((spec) => (
                    <li key={spec} style={{ marginBottom: 4 }}>
                      {spec}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="row-between" style={{ paddingTop: 6 }}>
              <span style={{ fontWeight: 600 }}>Quantity</span>
              <div className="qty-stepper">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(minQty, q - stepQty))}
                  aria-label="Decrease quantity"
                >
                  <Minus size={15} />
                </button>
                <span>{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + stepQty)}
                  aria-label="Increase quantity"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className={`btn btn-block ${added ? 'btn-success' : 'btn-primary'}`}
                onClick={handleAdd}
                disabled={product.stock <= 0}
              >
                {added ? (
                  <>
                    <Check size={18} /> Added to {isWholesale ? 'Bulk Cart' : 'Cart'}
                  </>
                ) : (
                  <>
                    <ShoppingCart size={18} /> Add to Cart — ₹{(Number(displayPrice) * qty).toLocaleString('en-IN')}
                  </>
                )}
              </button>
            </div>

            <div className="alert alert-info" style={{ margin: 0 }}>
              <ShieldCheck size={18} />
              <span>100% Genuine AquaPure hardware with doorstep warranty support.</span>
            </div>
          </div>
        </div>
      </main>

      <LightboxModal
        isOpen={zoomOpen}
        imageUrl={product.imageUrl}
        title={product.name}
        category={product.category}
        onClose={() => setZoomOpen(false)}
      />

      <BottomNav mode={isWholesale ? 'dealer' : 'customer'} />
    </div>
  );
}
