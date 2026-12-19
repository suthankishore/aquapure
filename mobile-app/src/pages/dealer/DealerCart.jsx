import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Plus, Minus, Trash2, CheckCircle2, CreditCard, Mail, MessageSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getFallbackImage } from '../../data/products';
import { finalizeAndSaveOrder } from '../../services/notifications';
import MapAddressPicker, { DEFAULT_CENTER } from '../../components/MapAddressPicker';
import RazorpayTestModal from '../../components/RazorpayTestModal';
import ReferralBox, { calculateReferralDiscount } from '../../components/ReferralBox';
import BottomNav from '../../components/BottomNav';

export default function DealerCart() {
  const { currentUser, userProfile, updateLocalUserProfile } = useAuth();
  const { wholesaleCart, wholesaleTotals, updateQty, removeFromCart, clearCart } = useCart();

  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState(DEFAULT_CENTER);
  const [appliedReferral, setAppliedReferral] = useState(null);
  const [useServiceCredit, setUseServiceCredit] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [cancelledNotice, setCancelledNotice] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);

  const discountAmount = userProfile?.hasUsedReferral
    ? 0
    : calculateReferralDiscount(wholesaleTotals.subtotal, appliedReferral);
  const payableAfterReferral = Math.max(0, wholesaleTotals.subtotal - discountAmount);
  const availableCredit = Math.max(0, Number(userProfile?.serviceCredit || 0));
  const serviceCreditUsed =
    useServiceCredit && availableCredit > 0
      ? Math.min(availableCredit, payableAfterReferral)
      : 0;
  const finalTotal = Math.max(0, payableAfterReferral - serviceCreditUsed);

  const handleCheckout = () => {
    setError('');
    setCancelledNotice('');
    if (wholesaleCart.length === 0) {
      setError('Your bulk cart is empty.');
      return;
    }
    if (!address.trim()) {
      setError('Please enter or select your warehouse delivery address on the map.');
      return;
    }
    setPaymentModalOpen(true);
  };

  const handleSimulatedPaymentSuccess = async (paymentId) => {
    const savedOrder = await finalizeAndSaveOrder({
      userProfile,
      currentUser,
      items: wholesaleCart,
      totalAmount: finalTotal,
      address,
      lat: coords.lat,
      lng: coords.lng,
      paymentId,
      userRole: 'Dealer',
      referralCodeUsed: discountAmount > 0 ? appliedReferral?.code : null,
      referrerUid: discountAmount > 0 ? appliedReferral?.referrerUid : null,
      discountAmount,
      serviceCreditUsed,
    });
    clearCart(true);
    const localPatch = {};
    if (discountAmount > 0 && appliedReferral?.code) {
      localPatch.hasUsedReferral = true;
    }
    if (serviceCreditUsed > 0) {
      localPatch.serviceCredit = Math.max(0, availableCredit - serviceCreditUsed);
    }
    if (Object.keys(localPatch).length > 0 && updateLocalUserProfile) {
      updateLocalUserProfile(localPatch);
    }
    setAppliedReferral(null);
    setUseServiceCredit(false);
    setPaymentModalOpen(false);
    setCompletedOrder(savedOrder);
  };

  const handlePaymentCancel = () => {
    setPaymentModalOpen(false);
    setCancelledNotice('Payment cancelled. Your bulk cart items are still saved.');
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-logo">
            <ShoppingCart size={22} />
            <span>Bulk Order Cart</span>
            <span className="brand-badge">Dealer</span>
          </div>
          <span className="text-muted">{wholesaleTotals.totalCount} units</span>
        </div>
      </header>

      <main className="page-container">
        {completedOrder ? (
          <div className="card stack" style={{ maxWidth: 540, margin: '24px auto', textAlign: 'center' }}>
            <CheckCircle2 size={54} color="var(--success)" style={{ margin: '0 auto' }} />
            <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Bulk Order Confirmed!</h1>
            <p className="text-muted" style={{ margin: 0 }}>
              Wholesale dispatch request submitted and notifications sent.
            </p>
            <div className="alert alert-success" style={{ justifyContent: 'center', margin: '6px 0', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div>
                Firestore Order ID: <strong>{completedOrder.firestoreOrderId}</strong>
              </div>
              <div>
                Payment ID: <strong>{completedOrder.paymentId}</strong>
              </div>
              <div>
                Total Paid: <strong>₹{completedOrder.totalAmount.toLocaleString('en-IN')}</strong>
              </div>
            </div>
            {completedOrder.emailSent && (
              <div className="alert alert-info" style={{ justifyContent: 'center', margin: 0 }}>
                <Mail size={16} />
                <span>Confirmation email sent to {completedOrder.userEmail}</span>
              </div>
            )}
            {completedOrder.smsSent && (
              <div className="alert alert-info" style={{ justifyContent: 'center', margin: 0 }}>
                <MessageSquare size={16} />
                <span>SMS confirmation sent to {completedOrder.smsPhone}</span>
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/dealer/orders" className="btn btn-primary">
                View Bulk Orders
              </Link>
              <Link to="/dealer" className="btn btn-secondary">
                Back to Wholesale Catalog
              </Link>
            </div>
          </div>
        ) : wholesaleCart.length === 0 ? (
          <div className="empty-state">
            <ShoppingCart size={36} style={{ margin: '0 auto 10px', opacity: 0.6 }} />
            <h2 style={{ margin: '0 0 6px', fontSize: '1.1rem' }}>Bulk cart is empty</h2>
            <p className="text-muted" style={{ margin: '0 0 14px' }}>
              Add wholesale units meeting MOQ from the Dealer Catalog.
            </p>
            <Link to="/dealer" className="btn btn-primary">
              Browse Wholesale Catalog
            </Link>
          </div>
        ) : (
          <div className="checkout-grid">
            <section className="card">
              <h2 className="section-title" style={{ marginBottom: 10 }}>Wholesale Items</h2>
              {wholesaleCart.map((item) => {
                const moq = Math.max(1, Number(item.moq) || 1);
                return (
                  <div key={item.id} className="cart-item">
                    <Link to={`/product/${item.id}`} state={{ isWholesale: true }} style={{ flexShrink: 0 }}>
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="cart-item-img"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = getFallbackImage(item.category);
                        }}
                      />
                    </Link>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Link to={`/product/${item.id}`} state={{ isWholesale: true }}>
                        <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{item.name}</div>
                      </Link>
                      <div className="text-muted">
                        ₹{Number(item.price).toLocaleString('en-IN')} / unit (MOQ: {moq})
                      </div>
                      <div className="row-between" style={{ marginTop: 8 }}>
                        <div className="qty-stepper">
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, Math.max(moq, item.qty - moq), true)}
                            aria-label="Decrease quantity"
                          >
                            <Minus size={14} />
                          </button>
                          <span>{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, item.qty + moq, true)}
                            aria-label="Increase quantity"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => removeFromCart(item.id, true)}
                          aria-label="Remove item"
                        >
                          <Trash2 size={16} color="var(--danger)" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>

            <section className="card stack">
              <h2 className="section-title">Dispatch Location &amp; Payment</h2>

              {error && <div className="alert alert-error">{error}</div>}
              {cancelledNotice && <div className="alert alert-info">{cancelledNotice}</div>}

              <MapAddressPicker
                lat={coords.lat}
                lng={coords.lng}
                address={address}
                onCoordinatesChange={(lat, lng) => setCoords({ lat, lng })}
                onAddressChange={setAddress}
              />

              <div className="form-group" style={{ marginBottom: 4 }}>
                <label className="form-label" htmlFor="dealer-address">
                  Store / Warehouse Address
                </label>
                <textarea
                  id="dealer-address"
                  rows={3}
                  className="textarea"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Shop/Warehouse No, Industrial Estate, City, Pincode"
                  required
                />
              </div>

              <ReferralBox
                subtotal={wholesaleTotals.subtotal}
                currentUser={currentUser}
                userProfile={userProfile}
                appliedReferral={appliedReferral}
                onApplyReferral={setAppliedReferral}
                onRemoveReferral={() => setAppliedReferral(null)}
                useServiceCredit={useServiceCredit}
                onToggleServiceCredit={setUseServiceCredit}
              />

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }} className="stack">
                <div className="row-between">
                  <span className="text-muted">Total Units</span>
                  <strong>{wholesaleTotals.totalCount} units</strong>
                </div>
                <div className="row-between">
                  <span className="text-muted">Subtotal</span>
                  <strong>₹{wholesaleTotals.subtotal.toLocaleString('en-IN')}</strong>
                </div>
                {discountAmount > 0 && (
                  <div className="row-between">
                    <span className="text-muted">Referral Discount ({appliedReferral?.code})</span>
                    <strong style={{ color: 'var(--success)' }}>
                      -₹{discountAmount.toLocaleString('en-IN')}
                    </strong>
                  </div>
                )}
                {serviceCreditUsed > 0 && (
                  <div className="row-between">
                    <span className="text-muted">Service Credit Applied</span>
                    <strong style={{ color: 'var(--success)' }}>
                      -₹{serviceCreditUsed.toLocaleString('en-IN')}
                    </strong>
                  </div>
                )}
                <div className="row-between" style={{ fontSize: '1.12rem' }}>
                  <strong>Wholesale Payable</strong>
                  <strong style={{ color: 'var(--primary)' }}>
                    ₹{finalTotal.toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={handleCheckout}
              >
                <CreditCard size={18} />
                {`Pay ₹${finalTotal.toLocaleString('en-IN')} (Razorpay Test)`}
              </button>
            </section>
          </div>
        )}
      </main>

      <RazorpayTestModal
        isOpen={paymentModalOpen}
        amount={finalTotal}
        customerName={userProfile?.name}
        customerEmail={userProfile?.email || currentUser?.email}
        onPaymentSuccess={handleSimulatedPaymentSuccess}
        onCancel={handlePaymentCancel}
      />

      <BottomNav mode="dealer" />
    </div>
  );
}
