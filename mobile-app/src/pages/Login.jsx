import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Droplets, LogIn, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Login() {
  const { currentUser, userRole, login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (currentUser && userRole) {
    if (userRole === 'Dealer') return <Navigate to="/dealer" replace />;
    if (userRole === 'Customer') return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { profile } = await login(email, password);
      if (profile.role === 'Admin') {
        setError('Admin accounts should sign in via the AquaPure Admin Panel.');
      } else if (profile.role === 'Dealer') {
        navigate('/dealer', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Failed to sign in. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="row-between" style={{ marginBottom: 18 }}>
          <div className="brand-logo">
            <Droplets size={24} />
            <span>AquaPure</span>
          </div>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Toggle theme">
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>

        <h1 style={{ fontSize: '1.35rem', margin: '0 0 4px' }}>Welcome Back</h1>
        <p className="text-muted" style={{ margin: '0 0 18px' }}>
          Sign in to shop water purifiers, book service, or access your dealer portal.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            <LogIn size={17} />
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'center' }}>
          <p className="text-muted" style={{ margin: 0 }}>
            New to AquaPure?{' '}
            <Link to="/signup" style={{ color: 'var(--primary)', fontWeight: 700 }}>
              Create Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
