import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, Search, Moon, Sun, ShoppingCart } from 'lucide-react';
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
import PushAlertButton from '../../components/PushAlertButton';
import { ProductGridSkeleton } from '../../components/SkeletonLoaders';

export default function Home() {
  const { isDark, toggleTheme } = useTheme();
  const { retailTotals } = useCart();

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

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-logo">
            <Droplets size={23} />
            <span>AquaPure</span>
          </div>
          <div className="header-actions">
            <PushAlertButton />
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Toggle dark mode">
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link to="/cart" className="icon-btn" aria-label="Open cart">
              <ShoppingCart size={18} />
              {retailTotals.totalCount > 0 && (
                <span className="nav-badge" style={{ top: -5, right: -5 }}>
                  {retailTotals.totalCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      <main className="page-container">
        <div className="search-box">
          <Search size={18} />
          <input
            type="search"
            className="search-input"
            placeholder="Search RO purifiers, dispensers, pumps, filters..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search products"
          />
        </div>

        <div className="chips-row" role="tablist" aria-label="Product categories">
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
          <h2 className="section-title">
            {selectedCategory === 'All' ? 'All Products' : selectedCategory} ({filteredProducts.length})
          </h2>
          <span className="text-muted">Free installation support</span>
        </div>

        {loadingProducts ? (
          <ProductGridSkeleton count={8} />
        ) : filteredProducts.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: 0, fontWeight: 600 }}>No matching products found.</p>
            <p style={{ margin: '6px 0 0', fontSize: '0.85rem' }}>Try another search term or category.</p>
          </div>
        ) : (
          <div className="product-grid">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} mode="retail" />
            ))}
          </div>
        )}
      </main>

      <BottomNav mode="customer" />
    </div>
  );
}
