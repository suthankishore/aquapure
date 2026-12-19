import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ShieldCheck,
  Package,
  Users,
  Wrench,
  LogOut,
  Moon,
  Sun,
  Check,
  X,
  Plus,
  Pencil,
  Trash2,
  Boxes,
  Upload,
} from 'lucide-react';
import { db, isFirebaseConfigured } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import {
  PRODUCT_CATEGORIES,
  getFallbackImage,
  normalizeProduct,
} from '../../data/products';
import { uploadImageToCloudinary } from '../../utils/cloudinary';
import PushAlertButton from '../../components/PushAlertButton';

const ORDER_STATUSES = [
  'Pending',
  'Placed',
  'Confirmed',
  'Processing',
  'Out for Delivery',
  'Shipped',
  'Delivered',
  'Cancelled',
];
const SERVICE_STATUSES = ['Open', 'Assigned', 'Completed'];

const EMPTY_PRODUCT_FORM = {
  name: '',
  category: 'Purifiers',
  price: '',
  dealerPrice: '',
  moq: 1,
  stock: 50,
  description: '',
  imageUrl: '',
};

export default function AdminDashboard() {
  const { userProfile, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('orders');
  const [roleFilter, setRoleFilter] = useState('All');
  const [orders, setOrders] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [services, setServices] = useState([]);
  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('All');

  const [feedback, setFeedback] = useState('');

  // Product Add/Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    if (!isFirebaseConfigured) return undefined;

    const unsubOrders = onSnapshot(collection(db, 'orders'), (snapshot) => {
      const list = snapshot.docs.map((d) => ({ docId: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setOrders(list);
    });

    const dealersQuery = query(collection(db, 'users'), where('role', '==', 'Dealer'));
    const unsubDealers = onSnapshot(dealersQuery, (snapshot) => {
      const list = snapshot.docs.map((d) => ({ docId: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setDealers(list);
    });

    const unsubServices = onSnapshot(collection(db, 'services'), (snapshot) => {
      const list = snapshot.docs.map((d) => ({ docId: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setServices(list);
    });

    const unsubProducts = onSnapshot(collection(db, 'products'), (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        docId: d.id,
        ...normalizeProduct(d.data(), d.id),
      }));
      list.sort((a, b) => {
        const orderA = Number(a.serialNo) || 9999;
        const orderB = Number(b.serialNo) || 9999;
        if (orderA !== orderB) return orderA - orderB;
        return (a.name || '').localeCompare(b.name || '');
      });
      setProducts(list);
    });

    return () => {
      unsubOrders();
      unsubDealers();
      unsubServices();
      unsubProducts();
    };
  }, []);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  const filteredOrders = useMemo(() => {
    if (roleFilter === 'All') return orders;
    return orders.filter((o) => o.userRole === roleFilter);
  }, [orders, roleFilter]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((item) => {
      const matchesCat =
        productCategoryFilter === 'All' || item.category === productCategoryFilter;
      const matchesSearch =
        !q ||
        item.name?.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q) ||
        item.id?.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, productSearch, productCategoryFilter]);

  const totalRevenue = useMemo(
    () => orders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0),
    [orders]
  );

  const pendingDealersCount = useMemo(
    () => dealers.filter((d) => d.dealerStatus === 'Pending').length,
    [dealers]
  );

  const openServicesCount = useMemo(
    () => services.filter((s) => s.status !== 'Completed').length,
    [services]
  );

  const handleOrderStatusChange = async (docId, newStatus) => {
    const targetOrder = orders.find((o) => o.docId === docId);
    const beforeStatus = targetOrder?.status || '';
    if (beforeStatus === newStatus) return;

    await updateDoc(doc(db, 'orders', docId), { status: newStatus });

    if (targetOrder?.userId) {
      try {
        await fetch('/api/send-order-push', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: targetOrder.userId,
            orderId: targetOrder.orderId || docId,
            docId,
            beforeStatus,
            newStatus,
          }),
        });
      } catch (pushErr) {
        console.warn('Order status push call skipped:', pushErr);
      }
    }
  };

  const handleDealerStatusChange = async (docId, dealerStatus) => {
    await updateDoc(doc(db, 'users', docId), { dealerStatus });
  };

  const handleServiceStatusChange = async (docId, status) => {
    await updateDoc(doc(db, 'services', docId), { status });
  };

  const openAddModal = () => {
    setEditingProduct(null);
    setProductForm(EMPTY_PRODUCT_FORM);
    setSelectedFile(null);
    setModalError('');
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name || '',
      category: product.category || 'Purifiers',
      price: product.price ?? product.retailPrice ?? '',
      dealerPrice: product.dealerPrice ?? product.wholesalePrice ?? '',
      moq: product.moq ?? 1,
      stock: product.stock ?? 50,
      description: product.description || '',
      imageUrl: product.imageUrl || '',
    });
    setSelectedFile(null);
    setModalError('');
    setModalOpen(true);
  };

  const closeProductModal = () => {
    if (savingProduct) return;
    setModalOpen(false);
    setEditingProduct(null);
    setSelectedFile(null);
    setModalError('');
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!isFirebaseConfigured) {
      setModalError('Firebase is not configured.');
      return;
    }

    const customerPrice = Number(productForm.price);
    const dealerPrice = Number(productForm.dealerPrice);
    if (Number.isNaN(customerPrice) || customerPrice <= 0) {
      setModalError('Please enter a valid Customer price.');
      return;
    }
    if (Number.isNaN(dealerPrice) || dealerPrice <= 0) {
      setModalError('Please enter a valid Dealer price.');
      return;
    }

    setModalError('');
    setSavingProduct(true);

    try {
      let finalImageUrl = productForm.imageUrl.trim();

      if (selectedFile) {
        setUploadingImage(true);
        finalImageUrl = await uploadImageToCloudinary(selectedFile);
        setUploadingImage(false);
      }

      if (!finalImageUrl) {
        finalImageUrl = getFallbackImage(productForm.category);
      }

      const targetRef = editingProduct
        ? doc(db, 'products', editingProduct.docId)
        : doc(collection(db, 'products'));

      const payload = {
        serialNo: editingProduct?.serialNo || products.length + 1,
        id: editingProduct ? editingProduct.id || editingProduct.docId : targetRef.id,
        name: productForm.name.trim(),
        category: productForm.category,
        price: customerPrice,
        dealerPrice,
        retailPrice: customerPrice,
        wholesalePrice: dealerPrice,
        moq: Math.max(1, Number(productForm.moq) || 1),
        stock: Math.max(0, Number(productForm.stock) || 0),
        description: productForm.description.trim(),
        imageUrl: finalImageUrl,
        specs: editingProduct?.specs || [],
      };

      if (editingProduct) {
        await updateDoc(targetRef, payload);
        setFeedback(`Updated "${payload.name}" in Firestore.`);
      } else {
        await setDoc(targetRef, payload);
        setFeedback(`Added "${payload.name}" to Firestore.`);
      }

      setModalOpen(false);
      setEditingProduct(null);
      setSelectedFile(null);
    } catch (err) {
      setModalError(err.message || 'Could not save product.');
    } finally {
      setUploadingImage(false);
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.name}" from Firestore?`)) return;
    try {
      await deleteDoc(doc(db, 'products', product.docId));
      setFeedback(`Deleted "${product.name}".`);
    } catch (err) {
      setFeedback(`Delete failed: ${err.message}`);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const displayedPreviewSrc =
    previewUrl || productForm.imageUrl.trim() || getFallbackImage(productForm.category);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner" style={{ maxWidth: 1240 }}>
          <div className="brand-logo">
            <ShieldCheck size={23} />
            <span>AquaPure Admin</span>
            <span className="brand-badge">Live</span>
          </div>
          <div className="header-actions">
            <PushAlertButton />
            <button
              type="button"
              className={`btn btn-sm ${activeTab === 'products' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('products')}
            >
              <Boxes size={15} />
              Products ({products.length})
            </button>
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Toggle theme">
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button type="button" className="icon-btn" onClick={handleLogout} aria-label="Logout">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="admin-container">
        <div className="row-between" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem' }}>Operations Command Center</h1>
            <span className="text-muted">Signed in as {userProfile?.email || 'Admin'}</span>
          </div>
        </div>

        {feedback && <div className="alert alert-info">{feedback}</div>}

        <div className="admin-stats">
          <div className="stat-card">
            <div className="stat-label">Live Orders</div>
            <div className="stat-value">{orders.length}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total Revenue</div>
            <div className="stat-value">₹{totalRevenue.toLocaleString('en-IN')}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Pending Dealers</div>
            <div className="stat-value" style={{ color: 'var(--warning)' }}>
              {pendingDealersCount}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Catalog Products</div>
            <div className="stat-value" style={{ color: 'var(--primary)' }}>
              {products.length}
            </div>
          </div>
        </div>

        <div className="admin-tabs" role="tablist">
          <button
            type="button"
            className={`admin-tab ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => setActiveTab('orders')}
          >
            <Package size={16} /> Live Orders ({orders.length})
          </button>
          <button
            type="button"
            className={`admin-tab ${activeTab === 'dealers' ? 'active' : ''}`}
            onClick={() => setActiveTab('dealers')}
          >
            <Users size={16} /> Dealer Management ({dealers.length})
          </button>
          <button
            type="button"
            className={`admin-tab ${activeTab === 'services' ? 'active' : ''}`}
            onClick={() => setActiveTab('services')}
          >
            <Wrench size={16} /> Service Desk ({services.length}) ({openServicesCount} open)
          </button>
        </div>

        {activeTab === 'orders' && (
          <div className="stack">
            <div className="chips-row" style={{ marginBottom: 4 }}>
              {['All', 'Customer', 'Dealer'].map((role) => (
                <button
                  key={role}
                  type="button"
                  className={`chip ${roleFilter === role ? 'active' : ''}`}
                  onClick={() => setRoleFilter(role)}
                >
                  {role} Orders
                </button>
              ))}
            </div>

            {filteredOrders.length === 0 ? (
              <div className="empty-state">No orders received yet.</div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Buyer</th>
                      <th>Role</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Location</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((order) => (
                      <tr key={order.docId}>
                        <td>
                          <strong>{order.orderId}</strong>
                          <div className="text-muted" style={{ fontSize: '0.76rem' }}>
                            {order.paymentId}
                          </div>
                        </td>
                        <td>
                          <div>{order.userName}</div>
                          <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                            {order.userPhone || order.userEmail}
                          </div>
                        </td>
                        <td>
                          <span className="brand-badge">{order.userRole}</span>
                        </td>
                        <td>
                          {(order.items || []).map((i, idx) => (
                            <div key={idx} style={{ fontSize: '0.82rem' }}>
                              {i.name} × {i.qty}
                            </div>
                          ))}
                        </td>
                        <td>
                          <strong>₹{Number(order.totalAmount).toLocaleString('en-IN')}</strong>
                        </td>
                        <td style={{ maxWidth: 220 }}>
                          <div style={{ fontSize: '0.82rem' }}>{order.address}</div>
                          <div className="text-muted" style={{ fontSize: '0.74rem' }}>
                            {order.lat}, {order.lng}
                          </div>
                        </td>
                        <td>
                          <select
                            className="select"
                            style={{ minWidth: 130, padding: '6px 10px' }}
                            value={order.status || 'Placed'}
                            onChange={(e) => handleOrderStatusChange(order.docId, e.target.value)}
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'products' && (
          <div className="stack" style={{ gap: 14 }}>
            <div
              className="row-between"
              style={{ flexWrap: 'wrap', gap: 12, alignItems: 'center' }}
            >
              <input
                type="search"
                className="input"
                style={{ flex: '1 1 260px', maxWidth: 380 }}
                placeholder="Search products by name, description, or ID..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="text-muted" style={{ fontSize: '0.84rem' }}>
                  Showing {filteredProducts.length} of {products.length}
                </span>
                <button type="button" className="btn btn-primary btn-sm" onClick={openAddModal}>
                  <Plus size={16} /> Add Product
                </button>
              </div>
            </div>

            <div className="chips-row" style={{ marginBottom: 2 }}>
              {['All', ...PRODUCT_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`chip ${productCategoryFilter === cat ? 'active' : ''}`}
                  onClick={() => setProductCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="empty-state">
                <p style={{ margin: '0 0 12px', fontWeight: 600 }}>
                  {products.length === 0
                    ? 'No products in Firestore yet.'
                    : 'No products match the current filter.'}
                </p>
                {products.length === 0 && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={openAddModal}>
                    <Plus size={15} /> Add Product
                  </button>
                )}
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table" style={{ minWidth: 820 }}>
                  <thead>
                    <tr>
                      <th style={{ width: 48 }}>#</th>
                      <th>Product Name &amp; Details</th>
                      <th>Category</th>
                      <th>Customer Price (₹)</th>
                      <th>Dealer Price (₹)</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((product, index) => (
                      <tr key={product.docId}>
                        <td>
                          <strong>{product.serialNo || index + 1}</strong>
                        </td>
                        <td style={{ minWidth: 280 }}>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              style={{
                                width: 56,
                                height: 56,
                                borderRadius: 10,
                                objectFit: 'cover',
                                background: 'var(--surface-alt)',
                                border: '1px solid var(--border)',
                                flexShrink: 0,
                              }}
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = getFallbackImage(product.category);
                              }}
                            />
                            <div>
                              <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                                {product.name}
                              </div>
                              <div className="text-muted" style={{ fontSize: '0.8rem', marginTop: 2 }}>
                                {product.description}
                              </div>
                              {Array.isArray(product.specs) && product.specs.length > 0 && (
                                <div
                                  style={{
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    gap: 6,
                                    marginTop: 6,
                                  }}
                                >
                                  {product.specs.map((spec) => (
                                    <span
                                      key={spec}
                                      style={{
                                        fontSize: '0.72rem',
                                        padding: '2px 7px',
                                        borderRadius: 6,
                                        background: 'var(--surface-alt)',
                                        border: '1px solid var(--border)',
                                        color: 'var(--text-muted)',
                                      }}
                                    >
                                      {spec}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="brand-badge">{product.category}</span>
                          <div className="text-muted" style={{ fontSize: '0.74rem', marginTop: 6 }}>
                            ID: {product.id}
                          </div>
                        </td>
                        <td>
                          <strong style={{ fontSize: '0.98rem' }}>
                            ₹{Number(product.price).toLocaleString('en-IN')}
                          </strong>
                        </td>
                        <td>
                          <strong style={{ color: 'var(--primary)', fontSize: '0.98rem' }}>
                            ₹{Number(product.dealerPrice).toLocaleString('en-IN')}
                          </strong>
                          <div className="text-muted" style={{ fontSize: '0.76rem', marginTop: 4 }}>
                            MOQ: {product.moq} · Stock: {product.stock}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openEditModal(product)}
                            >
                              <Pencil size={14} /> Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteProduct(product)}
                            >
                              <Trash2 size={14} /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'dealers' && (
          <div>
            {dealers.length === 0 ? (
              <div className="empty-state">No dealers registered yet.</div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Dealer Name</th>
                      <th>Contact</th>
                      <th>Referral Code</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dealers.map((dealer) => (
                      <tr key={dealer.docId}>
                        <td>
                          <strong>{dealer.name}</strong>
                        </td>
                        <td>
                          <div>{dealer.email}</div>
                          <div className="text-muted">{dealer.phone}</div>
                        </td>
                        <td>{dealer.referralCode}</td>
                        <td>
                          <span
                            className={`status-badge status-${(dealer.dealerStatus || 'Pending').toLowerCase()}`}
                          >
                            {dealer.dealerStatus || 'Pending'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => handleDealerStatusChange(dealer.docId, 'Approved')}
                              disabled={dealer.dealerStatus === 'Approved'}
                            >
                              <Check size={14} /> Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDealerStatusChange(dealer.docId, 'Rejected')}
                              disabled={dealer.dealerStatus === 'Rejected'}
                            >
                              <X size={14} /> Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'services' && (
          <div>
            {services.length === 0 ? (
              <div className="empty-state">No service requests logged yet.</div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Ticket</th>
                      <th>Customer</th>
                      <th>Product Model</th>
                      <th>Issue</th>
                      <th>Visit Date &amp; Address</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {services.map((srv) => (
                      <tr key={srv.docId}>
                        <td>
                          <strong>{srv.serviceId}</strong>
                        </td>
                        <td>{srv.customerName}</td>
                        <td>{srv.productModel}</td>
                        <td style={{ maxWidth: 240 }}>{srv.issue}</td>
                        <td style={{ maxWidth: 220 }}>
                          <div>
                            <strong>{srv.preferredDate}</strong>
                          </div>
                          <div className="text-muted">{srv.address}</div>
                        </td>
                        <td>
                          <select
                            className="select"
                            style={{ minWidth: 130, padding: '6px 10px' }}
                            value={srv.status || 'Open'}
                            onChange={(e) => handleServiceStatusChange(srv.docId, e.target.value)}
                          >
                            {SERVICE_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {modalOpen && (
        <div
          className="lightbox-backdrop"
          onClick={closeProductModal}
          role="dialog"
          aria-modal="true"
          aria-label={editingProduct ? 'Edit Product' : 'Add Product'}
        >
          <div
            className="lightbox-content"
            style={{ maxWidth: 560, maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="lightbox-toolbar">
              <strong>{editingProduct ? 'Edit Product' : 'Add New Product'}</strong>
              <button
                type="button"
                className="icon-btn"
                onClick={closeProductModal}
                disabled={savingProduct}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} style={{ padding: 18 }}>
              {modalError && <div className="alert alert-error">{modalError}</div>}

              <div className="form-group">
                <label className="form-label" htmlFor="prod-name">Product Name</label>
                <input
                  id="prod-name"
                  type="text"
                  className="input"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  placeholder="AquaPure Pro RO+UV 12L"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="prod-cat">Category</label>
                  <select
                    id="prod-cat"
                    className="select"
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="prod-stock">Stock</label>
                  <input
                    id="prod-stock"
                    type="number"
                    min="0"
                    className="input"
                    value={productForm.stock}
                    onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="prod-price">Customer Price (₹)</label>
                  <input
                    id="prod-price"
                    type="number"
                    min="1"
                    className="input"
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="prod-dealer-price">Dealer Price (₹)</label>
                  <input
                    id="prod-dealer-price"
                    type="number"
                    min="1"
                    className="input"
                    value={productForm.dealerPrice}
                    onChange={(e) =>
                      setProductForm({ ...productForm, dealerPrice: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="prod-moq">Dealer MOQ</label>
                  <input
                    id="prod-moq"
                    type="number"
                    min="1"
                    className="input"
                    value={productForm.moq}
                    onChange={(e) => setProductForm({ ...productForm, moq: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prod-desc">Description</label>
                <textarea
                  id="prod-desc"
                  rows={2}
                  className="textarea"
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  placeholder="Key purification stages, capacity, and compatibility"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prod-file">
                  Upload Product Image (Cloudinary)
                </label>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10 }}>
                  <img
                    src={displayedPreviewSrc}
                    alt="Product preview"
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: 10,
                      objectFit: 'cover',
                      border: '1px solid var(--border)',
                      background: 'var(--surface-alt)',
                      flexShrink: 0,
                    }}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = getFallbackImage(productForm.category);
                    }}
                  />
                  <div style={{ flex: 1 }}>
                    <input
                      id="prod-file"
                      type="file"
                      accept="image/*"
                      className="input"
                      style={{ padding: 8 }}
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    />
                    <div className="text-muted" style={{ fontSize: '0.76rem', marginTop: 4 }}>
                      {selectedFile
                        ? `Selected: ${selectedFile.name}`
                        : 'Optional: choose an image to upload to Cloudinary, or use URL below.'}
                    </div>
                  </div>
                </div>

                <label className="form-label" htmlFor="prod-url">
                  Image URL (Fallback)
                </label>
                <input
                  id="prod-url"
                  type="url"
                  className="input"
                  value={productForm.imageUrl}
                  onChange={(e) => setProductForm({ ...productForm, imageUrl: e.target.value })}
                  placeholder="https://res.cloudinary.com/..."
                />
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeProductModal}
                  disabled={savingProduct}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingProduct}>
                  <Upload size={16} />
                  {uploadingImage
                    ? 'Uploading to Cloudinary...'
                    : savingProduct
                      ? 'Saving Product...'
                      : editingProduct
                        ? 'Save Changes'
                        : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
