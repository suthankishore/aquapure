import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Plus, Minus, Check } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { getFallbackImage } from '../data/products';

export default function ProductCard({ product, mode = 'retail' }) {
  const { addToCart } = useCart();
  const isWholesale = mode === 'wholesale';
  const minQty = isWholesale ? Math.max(1, Number(product.moq) || 1) : 1;
  const [qty, setQty] = useState(minQty);
  const [added, setAdded] = useState(false);

  const displayPrice = isWholesale ? product.wholesalePrice : product.retailPrice;

  const handleAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, qty, isWholesale);
    window.dispatchEvent(
      new CustomEvent('aquapure:cart-added', {
        detail: { name: product.name, qty },
      })
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  return (
    <div className="product-card">
      <Link to={`/product/${product.id}`} state={{ product, isWholesale }} className="product-thumb-wrap">
        <img
          src={product.imageUrl}
          alt={product.name}
          className="product-thumb"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = getFallbackImage(product.category);
          }}
        />
        <span className="category-tag">{product.category}</span>
        {isWholesale && <span className="moq-badge">MOQ: {minQty}</span>}
      </Link>

      <div className="product-body">
        <Link to={`/product/${product.id}`} state={{ product, isWholesale }}>
          <h3 className="product-title">{product.name}</h3>
        </Link>

        <div className="price-row">
          <span className="price-main">₹{Number(displayPrice).toLocaleString('en-IN')}</span>
          {isWholesale && (
            <span className="price-strike">₹{Number(product.retailPrice).toLocaleString('en-IN')}</span>
          )}
        </div>

        {isWholesale && (
          <div className="row-between" style={{ marginTop: 4 }}>
            <div className="qty-stepper" aria-label="Bulk quantity">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(minQty, q - minQty))}
                aria-label="Decrease quantity"
              >
                <Minus size={14} />
              </button>
              <span>{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => q + minQty)}
                aria-label="Increase quantity"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          className={`btn btn-sm btn-block ${added ? 'btn-success' : 'btn-primary'}`}
          onClick={handleAdd}
          disabled={product.stock <= 0}
        >
          {added ? (
            <>
              <Check size={15} /> Added
            </>
          ) : (
            <>
              <ShoppingCart size={15} /> {isWholesale ? `Add ${qty} Units` : 'Add to Cart'}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
