import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Droplets, UserPlus, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Signup() {
  const { currentUser, userRole, signup } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [role, setRole] = useState('Customer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (currentUser && userRole) {
    if (userRole === 'Admin') return <Navigate to="/admin" replace />;
    if (userRole === 'Dealer') return <Navigate to="/dealer" replace />;
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const { profile } = await signup({ name, email, phone, password, role });
      if (profile.role === 'Dealer') {
        navigate('/dealer', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Could not create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="row-between" style={{ marginBottom: 16 }}>
          <div className="brand-logo">
            <Droplets size={24} />
            <span>AquaPure</span>
          </div>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Toggle theme">
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        <h1 style={{ fontSize: '1.35rem', margin: '0 0 4px' }}>Create Account</h1>
        <p className="text-muted" style={{ margin: '0 0 14px' }}>
          Choose Customer for home orders or Dealer for wholesale MOQ pricing.
        </p>

        <div className="role-toggle" role="group" aria-label="Select account role">
          <button
            type="button"
            className={`role-option ${role === 'Customer' ? 'active' : ''}`}
            onClick={() => setRole('Customer')}
          >
            Customer
          </button>
          <button
            type="button"
            className={`role-option ${role === 'Dealer' ? 'active' : ''}`}
            onClick={() => setRole('Dealer')}
          >
            Dealer (Wholesale)
          </button>
        </div>

        {role === 'Dealer' && (
          <div className="alert alert-info">
            Dealer accounts start in <strong>Pending</strong> status and unlock automatically as soon as Admin approves.
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="signup-name">Full Name / Business Name</label>
            <input
              id="signup-name"
              type="text"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Karthik Water Solutions"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="signup-email">Email Address</label>
            <input
              id="signup-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="signup-phone">Phone Number (SMS Alerts)</label>
            <input
              id="signup-phone"
              type="tel"
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919876543210"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="signup-password">Password</label>
            <input
              id="signup-password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              minLength={6}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            <UserPlus size={17} />
            {submitting ? 'Creating Account...' : `Sign Up as ${role}`}
          </button>
        </form>

        <p className="text-muted" style={{ textAlign: 'center', marginTop: 16, marginBottom: 0 }}>
          Already registered?{' '}
          <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 700 }}>
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
