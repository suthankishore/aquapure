import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, Moon, Sun } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

export default function AdminLogin() {
  const { currentUser, userRole, adminLogin } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (currentUser && userRole === 'Admin') {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await adminLogin(email, password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Access Denied: Admin privileges required.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="row-between" style={{ marginBottom: 18 }}>
          <div className="brand-logo">
            <ShieldCheck size={24} />
            <span>AquaPure Admin</span>
          </div>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Toggle theme">
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        <h1 style={{ fontSize: '1.3rem', margin: '0 0 4px' }}>Admin Operations Portal</h1>
        <p className="text-muted" style={{ margin: '0 0 18px' }}>
          Authorized administrators only. Public signup is disabled for Admin accounts.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="admin-email">Admin Email</label>
            <input
              id="admin-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@aquapure.com"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            <Lock size={17} />
            {submitting ? 'Verifying...' : 'Sign In to Admin'}
          </button>
        </form>

        <div
          className="card"
          style={{
            marginTop: 16,
            padding: 14,
            background: 'var(--surface-alt)',
            boxShadow: 'none',
          }}
        >
          <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 6 }}>
            Demo Admin Credentials
          </div>
          <div className="text-muted" style={{ fontSize: '0.82rem', marginBottom: 10 }}>
            <div>Email: admin@aqua.com</div>
            <div>Password: Admin@123</div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm btn-block"
            onClick={() => {
              setEmail('admin@aqua.com');
              setPassword('Admin@123');
            }}
          >
            Auto-fill Demo Credentials
          </button>
        </div>

        <p className="text-muted" style={{ textAlign: 'center', marginTop: 14, marginBottom: 0, fontSize: '0.8rem' }}>
          AquaPure Admin Operations Portal
        </p>
      </div>
    </div>
  );
}
