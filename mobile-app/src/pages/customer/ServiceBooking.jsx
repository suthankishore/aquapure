import React, { useEffect, useState } from 'react';
import { addDoc, collection, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';
import { Wrench, Calendar, CheckCircle2 } from 'lucide-react';
import { db, isFirebaseConfigured } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { PRODUCTS } from '../../data/products';
import BottomNav from '../../components/BottomNav';

export default function ServiceBooking() {
  const { currentUser, userProfile } = useAuth();

  const [productModel, setProductModel] = useState(PRODUCTS[0].name);
  const [issue, setIssue] = useState('');
  const [preferredDate, setPreferredDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');
  const [requests, setRequests] = useState([]);

  useEffect(() => {
    if (!currentUser || !isFirebaseConfigured) return undefined;

    const q = query(collection(db, 'services'), where('userId', '==', currentUser.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map((d) => ({ docId: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setRequests(list);
    });

    return () => unsubscribe();
  }, [currentUser]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const serviceId = `SRV-${Date.now()}`;
      const payload = {
        serviceId,
        userId: currentUser.uid,
        customerName: userProfile?.name || currentUser.email,
        productModel: productModel.trim(),
        issue: issue.trim(),
        preferredDate,
        address: address.trim(),
        status: 'Open',
        createdAt: serverTimestamp(),
      };

      if (isFirebaseConfigured) {
        await addDoc(collection(db, 'services'), payload);
      } else {
        setRequests((prev) => [{ docId: serviceId, ...payload }, ...prev]);
      }

      setSuccessMsg(`Service ticket ${serviceId} booked! Our technician will reach out shortly.`);
      setIssue('');
    } catch (err) {
      setError(err.message || 'Could not submit service booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-logo">
            <Wrench size={22} />
            <span>Service &amp; Installation</span>
          </div>
        </div>
      </header>

      <main className="page-container">
        <div className="checkout-grid">
          <section className="card">
            <h2 className="section-title" style={{ marginBottom: 12 }}>
              Book Technician Visit
            </h2>

            {successMsg && (
              <div className="alert alert-success">
                <CheckCircle2 size={18} />
                <span>{successMsg}</span>
              </div>
            )}
            {error && <div className="alert alert-error">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="srv-model">Purifier / Product Model</label>
                <input
                  id="srv-model"
                  list="purifier-models"
                  className="input"
                  value={productModel}
                  onChange={(e) => setProductModel(e.target.value)}
                  required
                />
                <datalist id="purifier-models">
                  {PRODUCTS.filter((p) => p.category === 'Purifiers' || p.category === 'Dispensers').map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="srv-issue">Service Type / Issue Description</label>
                <textarea
                  id="srv-issue"
                  rows={3}
                  className="textarea"
                  value={issue}
                  onChange={(e) => setIssue(e.target.value)}
                  placeholder="e.g. New wall installation, low water flow, filter replacement, TDS check..."
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="srv-date">Preferred Visit Date</label>
                <input
                  id="srv-date"
                  type="date"
                  className="input"
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="srv-address">Service Address</label>
                <textarea
                  id="srv-address"
                  rows={2}
                  className="textarea"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Complete address for technician visit"
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                <Calendar size={17} />
                {submitting ? 'Submitting Request...' : 'Book Service Visit'}
              </button>
            </form>
          </section>

          <section className="stack">
            <h2 className="section-title">My Service Requests ({requests.length})</h2>
            {requests.length === 0 ? (
              <div className="empty-state">
                No service requests booked yet.
              </div>
            ) : (
              requests.map((req) => (
                <div key={req.docId} className="card stack">
                  <div className="row-between">
                    <strong>{req.serviceId}</strong>
                    <span className={`status-badge status-${(req.status || 'Open').toLowerCase()}`}>
                      {req.status || 'Open'}
                    </span>
                  </div>
                  <div style={{ fontWeight: 600 }}>{req.productModel}</div>
                  <div className="text-muted">{req.issue}</div>
                  <div className="row-between text-muted" style={{ fontSize: '0.8rem' }}>
                    <span>Preferred: {req.preferredDate}</span>
                    <span>{req.address}</span>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      </main>

      <BottomNav mode="customer" />
    </div>
  );
}
