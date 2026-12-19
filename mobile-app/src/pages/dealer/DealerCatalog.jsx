import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, Search, Moon, Sun, ShoppingCart, Building2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useCart } from '../../context/CartContext';
import {
  PRODUCT_CATEGORIES,
  PRODUCTS,
  fetchCatalogProducts,
  getCachedCatalogState,
} from '../../data/products';
import ProductCard from '../../components/ProductCard';
import BottomNav from '../../components/BottomNav';
import DealerPending from './DealerPending';
import PushAlertButton from '../../components/PushAlertButton';
import { ProductGridSkeleton } from '../../components/SkeletonLoaders';

export default function DealerCatalog() {
  const { dealerStatus, userProfile } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { wholesaleTotals } = useCart();

  const initialCache = getCachedCatalogState();
  const [products, setProducts] = useState(() =>
    initialCache.hasLoadedCatalogOnce && initialCache.cachedProducts
      ? initialCache.cachedProducts
      : PRODUCTS
  );
  const [loadingProducts, setLoadingProducts] = useState(
    () => !(initialCache.hasLoadedCatalogOnce && initialCache.cachedProducts)
  );
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    const currentCache = getCachedCatalogState();
    if (currentCache.hasLoadedCatalogOnce && currentCache.cachedProducts) {
      setProducts(currentCache.cachedProducts);
      setLoadingProducts(false);
      return undefined;
    }

    let active = true;
    fetchCatalogProducts()
      .then((list) => {
        if (active && list.length > 0) {
          setProducts(list);
        }
      })
      .finally(() => {
        if (active) setLoadingProducts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((item) => {
      const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSearch =
        !q ||
        item.name?.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, search, selectedCategory]);

  if (dealerStatus !== 'Approved') {
    return <DealerPending />;
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-logo">
            <Droplets size={23} />
            <span>AquaPure</span>
            <span className="brand-badge">Dealer</span>
          </div>
          <div className="header-actions">
            <PushAlertButton />
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Toggle dark mode">
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link to="/dealer/cart" className="icon-btn" aria-label="Open bulk cart">
              <ShoppingCart size={18} />
              {wholesaleTotals.itemKinds > 0 && (
                <span className="nav-badge" style={{ top: -5, right: -5 }}>
                  {wholesaleTotals.itemKinds}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      <main className="page-container">
        <div className="referral-banner">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
              <Building2 size={18} />
              <span>Authorized Wholesale Portal — {userProfile?.name}</span>
            </div>
            <div style={{ fontSize: '0.84rem', opacity: 0.92, marginTop: 2 }}>
              Exclusive B2B dealer rates active. Minimum Order Quantity (MOQ) applies per SKU.
            </div>
          </div>
          <span className="status-badge status-approved" style={{ background: '#ffffff', color: '#047857' }}>
            Approved Dealer
          </span>
        </div>

        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            className="search-input"
            placeholder="Search wholesale SKUs, RO plants, spare kits..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search wholesale products"
          />
        </div>

        <div className="chips-row" role="tablist" aria-label="Wholesale categories">
          {['All', ...PRODUCT_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              className={`chip ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="section-header">
          <h2 className="section-title">Wholesale Catalog ({filteredProducts.length})</h2>
          <span className="text-muted">MOQ Bulk Rates</span>
        </div>

        {loadingProducts ? (
          <ProductGridSkeleton count={8} />
        ) : filteredProducts.length === 0 ? (
          <div className="empty-state">No matching wholesale products found.</div>
        ) : (
          <div className="product-grid">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} mode="wholesale" />
            ))}
          </div>
        )}
      </main>

      <BottomNav mode="dealer" />
    </div>
  );
}
