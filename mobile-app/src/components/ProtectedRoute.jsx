import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, allowedRoles = [], requireApprovedDealer = false }) {
  const { currentUser, userRole, dealerStatus, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading your AquaPure account...</p>
      </div>
    );
  }

  if (!currentUser) {
    if (allowedRoles.includes('Admin') && allowedRoles.length === 1) {
      return <Navigate to="/admin/login" state={{ from: location }} replace />;
    }
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
    if (userRole === 'Dealer') return <Navigate to="/dealer" replace />;
    if (userRole === 'Customer') return <Navigate to="/" replace />;
    return <Navigate to="/login" replace />;
  }

  if (requireApprovedDealer && userRole === 'Dealer' && dealerStatus !== 'Approved') {
    return <Navigate to="/dealer" replace />;
  }

  return children;
}
